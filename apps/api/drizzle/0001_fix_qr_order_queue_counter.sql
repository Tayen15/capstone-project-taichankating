-- Perbaikan: pesanan QR meja pertama di suatu hari gagal karena baris daily_queue_counters
-- untuk tanggal itu belum ada (FK orders.business_date). create_order sekarang membuatnya dulu.
CREATE OR REPLACE FUNCTION create_order(
  p_customer_name      text,
  p_source             text,
  p_type               text,
  p_items              jsonb,
  p_created_by         uuid DEFAULT NULL,
  p_customer_wa        text DEFAULT NULL,
  p_notes              text DEFAULT NULL,
  p_business_date      date DEFAULT NULL,
  p_table_id           uuid DEFAULT NULL,
  p_guest_token        uuid DEFAULT NULL,
  p_client_request_id  uuid DEFAULT NULL
)
RETURNS TABLE (order_id uuid, business_date date, queue_number integer, total_amount integer, queued_at timestamptz)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_date      date := coalesce(p_business_date, (now() AT TIME ZONE 'Asia/Jakarta')::date);
  v_items     jsonb;
  v_unknown   text;
  v_bad_qty   integer;
  v_queue     integer;
  v_order_id  uuid;
  r           record;
BEGIN
  IF nullif(btrim(p_customer_name), '') IS NULL THEN
    RAISE EXCEPTION 'Nama pembeli wajib diisi' USING ERRCODE = '22023';
  END IF;
  IF p_source = 'whatsapp' AND nullif(p_customer_wa, '') IS NULL THEN
    RAISE EXCEPTION 'Nomor WhatsApp wajib untuk pesanan dari WhatsApp' USING ERRCODE = '22023';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Pesanan minimal berisi 1 item' USING ERRCODE = '22023';
  END IF;

  -- 1) Parse + resolve menu (by id atau nama) + snapshot harga, dalam 1 query
  SELECT
    jsonb_agg(jsonb_build_object('menu_id', m.menu_id, 'quantity', x.quantity,
                                 'unit_price', m.price, 'note', nullif(btrim(x.note), ''))
              ORDER BY x.ord) FILTER (WHERE m.menu_id IS NOT NULL),
    string_agg(coalesce(x.menu_name, x.menu_id::text), ', ') FILTER (WHERE m.menu_id IS NULL),
    count(*) FILTER (WHERE x.quantity IS NULL OR x.quantity NOT BETWEEN 1 AND 99)
  INTO v_items, v_unknown, v_bad_qty
  FROM ROWS FROM (jsonb_to_recordset(p_items) AS (menu_id uuid, menu_name text, quantity integer, note text))
         WITH ORDINALITY AS x(menu_id, menu_name, quantity, note, ord)
  LEFT JOIN LATERAL (
    SELECT mm.menu_id, mm.price
    FROM menus mm
    WHERE mm.deactivated_at IS NULL
      AND ((x.menu_id IS NOT NULL AND mm.menu_id = x.menu_id)
        OR (x.menu_id IS NULL AND lower(mm.name) = lower(btrim(x.menu_name))))
    LIMIT 1
  ) m ON true;

  IF v_bad_qty > 0 THEN
    RAISE EXCEPTION 'Jumlah item harus 1–99 dan tidak boleh kosong' USING ERRCODE = '22023';
  END IF;
  IF v_unknown IS NOT NULL THEN
    RAISE EXCEPTION 'Menu tidak ditemukan / tidak aktif: %', v_unknown USING ERRCODE = '22023';
  END IF;

  -- 2) Stok (hanya menu yang punya baris daily_stocks hari itu). Urut menu_id → anti-deadlock.
  FOR r IN
    SELECT (e->>'menu_id')::uuid AS menu_id, sum((e->>'quantity')::int) AS qty
    FROM jsonb_array_elements(v_items) e
    GROUP BY 1 ORDER BY 1
  LOOP
    UPDATE daily_stocks s
       SET remaining_stock = s.remaining_stock - r.qty
     WHERE s.menu_id = r.menu_id AND s.stock_date = v_date AND s.remaining_stock >= r.qty;
    IF NOT FOUND AND EXISTS (SELECT 1 FROM daily_stocks s WHERE s.menu_id = r.menu_id AND s.stock_date = v_date) THEN
      RAISE EXCEPTION 'Stok % tidak mencukupi', (SELECT name FROM menus WHERE menu_id = r.menu_id)
        USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;

  -- 3) Nomor antrean atomik. QR meja WAJIB BAYAR DULU → nomor diberi trigger saat lunas.
  IF p_source <> 'qr_table' THEN
    v_queue := next_queue_number(v_date);
  END IF;

  -- Pastikan baris counter tanggal ini ada (FK orders.business_date → daily_queue_counters).
  -- Pesanan QR meja belum memanggil next_queue_number() saat dibuat, jadi tanpa baris ini
  -- pesanan QR pertama di hari itu gagal (foreign key violation) bila belum ada pesanan kasir.
  INSERT INTO daily_queue_counters (queue_date) VALUES (v_date) ON CONFLICT DO NOTHING;

  -- 4) Header + item (trigger statement-level menghitung total_amount)
  INSERT INTO orders (business_date, queue_number, queued_at, customer_name, customer_wa,
                      order_source, order_type, notes, created_by,
                      table_id, guest_token, client_request_id)
  VALUES (v_date, v_queue, CASE WHEN v_queue IS NOT NULL THEN now() END,
          btrim(p_customer_name), nullif(p_customer_wa, ''),
          p_source, p_type, nullif(btrim(p_notes), ''), p_created_by,
          p_table_id, p_guest_token, p_client_request_id)
  RETURNING orders.order_id INTO v_order_id;

  INSERT INTO order_items (order_id, menu_id, quantity, unit_price, note)
  SELECT v_order_id, (e->>'menu_id')::uuid, (e->>'quantity')::smallint,
         (e->>'unit_price')::integer, e->>'note'
  FROM jsonb_array_elements(v_items) e;

  -- 5) Checklist pelengkap untuk bungkus / pick-up
  IF p_type IN ('takeaway', 'gojek_pickup') THEN
    INSERT INTO order_condiment_checks (order_id, condiment_id)
    SELECT v_order_id, cd.condiment_id FROM condiments cd WHERE cd.deactivated_at IS NULL;
  END IF;

  RETURN QUERY
    SELECT o.order_id, o.business_date, o.queue_number, o.total_amount, o.queued_at
    FROM orders o WHERE o.order_id = v_order_id;
END $$;
