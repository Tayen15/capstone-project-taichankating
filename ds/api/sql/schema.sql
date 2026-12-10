-- Salinan DDL (tabel, trigger, view) dari taichan_kating_full.sql, TANPA data dan tanpa
-- fungsi transaksi (02_functions). Dipakai test ds/api untuk membuat DB kosong.
-- Sumber skema tetap file SQL tim back-end; salin ulang bagian 01_schema + 03_views bila berubah.

-- =====================================================================
-- Taichan Kating — Skema Database (PostgreSQL 16+, optimal di PG 18 / Neon)
-- File   : 01_schema.sql
-- Urutan : (00_reset_dev) → 01_schema → 02_functions → 03_views → 04_seed_master → (opsional) 05_load_dummy
--
-- Konvensi:
--   * Nama tabel, kolom, dan nilai kode: bahasa Inggris, snake_case. Pesan error: bahasa Indonesia.
--   * TIDAK ada tipe ENUM dan TIDAK ada kolom `status`.
--     - Tahapan = kolom timestamp `<tahap>_at` yang boleh NULL.
--       NULL = belum terjadi; terisi = sudah terjadi pada waktu itu; sekali terisi tidak bisa diubah.
--     - Status ditentukan FRONTEND dari kolom *_at (aturan di docs/DATA_DICTIONARY.md §4).
--       DB tidak menyimpan status → tidak ada data turunan yang bisa tidak sinkron.
--     - Kategori tetap (sumber pesanan, metode bayar, dst.) = varchar + CHECK
--       → menambah nilai cukup ganti constraint, tanpa migrasi tipe.
--   * Nonaktif/arsip = `deactivated_at` (bukan boolean is_active).
--
-- Kondisi yang sering dipakai (dipakai juga di index parsial):
--   pesanan menunggu bayar : queued_at IS NULL     AND cancelled_at IS NULL
--   pesanan aktif (papan)  : queued_at IS NOT NULL AND completed_at IS NULL AND cancelled_at IS NULL
--   pembayaran pending     : paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL
--   pembayaran lunas sah   : paid_at IS NOT NULL AND refund_required_at IS NULL
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. UUIDv7
--    PG 18 sudah punya pg_catalog.uuidv7() bawaan. Untuk PG < 18 dibuat
--    polyfill public.uuidv7() dengan format RFC 9562 yang sama:
--    48 bit unix-ms | ver=7 | 74 bit acak | variant=10
-- ---------------------------------------------------------------------
DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.proname = 'uuidv7' AND n.nspname = 'pg_catalog' AND p.pronargs = 0
  ) THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.uuidv7() RETURNS uuid
      LANGUAGE sql VOLATILE PARALLEL SAFE AS $body$
        SELECT encode(
          set_bit(set_bit(
            overlay(uuid_send(gen_random_uuid())
                    PLACING substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3)
                    FROM 1 FOR 6),
          52, 1), 53, 1), 'hex')::uuid
      $body$;
    $fn$;
  END IF;
END
$do$;

-- ---------------------------------------------------------------------
-- 1. TABEL MASTER
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id         uuid         PRIMARY KEY DEFAULT uuidv7(),
  full_name       varchar(80)  NOT NULL,
  username        varchar(30)  NOT NULL,
  password_hash   text         NOT NULL,              -- bcrypt/argon2, BUKAN plaintext
  role            varchar(20)  NOT NULL DEFAULT 'cashier',
  deactivated_at  timestamptz,                        -- NULL = aktif
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_users_username CHECK (username ~ '^[a-z0-9_.]{3,30}$'),
  CONSTRAINT ck_users_role     CHECK (role IN ('owner', 'cashier'))
);
CREATE UNIQUE INDEX uq_users_username ON users (username);

CREATE TABLE menu_categories (
  category_id  uuid         PRIMARY KEY DEFAULT uuidv7(),
  name         varchar(40)  NOT NULL,
  sort_order   smallint     NOT NULL DEFAULT 0,
  created_at   timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_menu_categories_name ON menu_categories (lower(name));

CREATE TABLE menus (
  menu_id         uuid         PRIMARY KEY DEFAULT uuidv7(),
  category_id     uuid         NOT NULL REFERENCES menu_categories (category_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name            varchar(60)  NOT NULL,
  price           integer      NOT NULL,              -- Rupiah bulat (tanpa desimal)
  deactivated_at  timestamptz,                        -- NULL = dijual; menu lama tetap valid di histori
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_menus_price CHECK (price > 0 AND price <= 1000000)
);
CREATE UNIQUE INDEX uq_menus_name ON menus (lower(name));
CREATE INDEX ix_menus_category ON menus (category_id) WHERE deactivated_at IS NULL;

-- Opsional (stok di luar cakupan MVP brief): bila ada baris untuk menu+tanggal,
-- create_order() mengurangi stok secara atomik; bila tidak ada → stok tak dibatasi.
CREATE TABLE daily_stocks (
  stock_id         uuid         PRIMARY KEY DEFAULT uuidv7(),
  menu_id          uuid         NOT NULL REFERENCES menus (menu_id) ON DELETE CASCADE,
  stock_date       date         NOT NULL,
  initial_stock    integer      NOT NULL,
  remaining_stock  integer      NOT NULL,
  created_at       timestamptz  NOT NULL DEFAULT now(),
  updated_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT uq_daily_stocks UNIQUE (menu_id, stock_date),
  CONSTRAINT ck_daily_stocks_range CHECK (initial_stock >= 0 AND remaining_stock BETWEEN 0 AND initial_stock)
);
CREATE INDEX ix_daily_stocks_date ON daily_stocks (stock_date);

CREATE TABLE condiments (                            -- master checklist pelengkap bungkus (fitur tambahan)
  condiment_id    uuid         PRIMARY KEY DEFAULT uuidv7(),
  name            varchar(40)  NOT NULL,
  deactivated_at  timestamptz,
  created_at      timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_condiments_name ON condiments (lower(name));

-- Meja + QR self-order tanpa login. QR berisi URL https://<app>/meja/<qr_token>.
-- qr_token SENGAJA acak penuh (bukan uuidv7 / bukan table_id): tidak bocorkan waktu,
-- tidak bisa ditebak/diurutkan, dan bisa diganti (rotate) kalau QR difoto & disalahgunakan.
CREATE TABLE dining_tables (
  table_id        uuid         PRIMARY KEY DEFAULT uuidv7(),
  table_code      varchar(10)  NOT NULL,              -- label yang ditempel di meja, mis. 'M03'
  qr_token        varchar(32)  NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),
  seats           smallint     NOT NULL DEFAULT 4,
  deactivated_at  timestamptz,                        -- terisi = QR meja ditolak
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_dining_tables_code  CHECK (table_code ~ '^[A-Z0-9-]{1,10}$'),
  CONSTRAINT ck_dining_tables_token CHECK (qr_token ~ '^[a-f0-9]{32}$'),
  CONSTRAINT ck_dining_tables_seats CHECK (seats BETWEEN 1 AND 50)
);
CREATE UNIQUE INDEX uq_dining_tables_code  ON dining_tables (table_code);
CREATE UNIQUE INDEX uq_dining_tables_token ON dining_tables (qr_token);

-- ---------------------------------------------------------------------
-- 2. TABEL TRANSAKSI
-- ---------------------------------------------------------------------
-- Counter antrean per hari. Increment via INSERT .. ON CONFLICT DO UPDATE .. RETURNING
-- (atomik, row-lock sampai COMMIT) → nomor berurutan, unik, tanpa loncat walau rollback.
CREATE TABLE daily_queue_counters (
  queue_date   date         PRIMARY KEY,
  last_number  integer      NOT NULL DEFAULT 0,
  updated_at   timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_queue_last_number CHECK (last_number >= 0)
);

-- Antrean digabung ke orders (relasi 1:1). Tahapan = kolom *_at.
CREATE TABLE orders (
  order_id           uuid          PRIMARY KEY DEFAULT uuidv7(),
  business_date      date          NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date
                                   REFERENCES daily_queue_counters (queue_date),
  queue_number       integer,                        -- terisi bersamaan dengan queued_at
  customer_name      varchar(50)   NOT NULL,
  customer_wa        varchar(16),                    -- hanya nomor uji (format 62xxxx)
  order_source       varchar(20)   NOT NULL,
  order_type         varchar(20)   NOT NULL,
  total_amount       integer       NOT NULL DEFAULT 0,  -- dijaga trigger = SUM(order_items.subtotal)
  notes              varchar(200),
  table_id           uuid          REFERENCES dining_tables (table_id) ON DELETE RESTRICT,
  guest_token        uuid,                           -- id perangkat pembeli QR (localStorage), pengganti login
  client_request_id  uuid,                           -- idempotency key: tombol "Pesan" ditekan 2x = 1 pesanan
  created_by         uuid          REFERENCES users (user_id) ON DELETE SET NULL,
  -- tahapan (NULL = belum terjadi)
  created_at         timestamptz   NOT NULL DEFAULT now(),   -- pesanan dibuat
  queued_at          timestamptz,                    -- masuk antrean (QR: saat lunas)
  processing_at      timestamptz,                    -- mulai dimasak
  ready_at           timestamptz,                    -- siap diambil/diantar
  completed_at       timestamptz,                    -- diserahkan ke pembeli
  cancelled_at       timestamptz,                    -- dibatalkan
  cancelled_by       uuid          REFERENCES users (user_id) ON DELETE SET NULL,
  cancel_reason      varchar(200),
  updated_at         timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT uq_orders_queue UNIQUE (business_date, queue_number),
  CONSTRAINT ck_orders_source   CHECK (order_source IN ('cashier', 'whatsapp', 'qr_table')),
  CONSTRAINT ck_orders_type     CHECK (order_type IN ('dine_in', 'takeaway', 'gojek_pickup')),
  CONSTRAINT ck_orders_queue_number CHECK (queue_number > 0),
  CONSTRAINT ck_orders_total    CHECK (total_amount >= 0),
  CONSTRAINT ck_orders_customer_wa CHECK (customer_wa IS NULL OR customer_wa ~ '^62[0-9]{8,13}$'),
  CONSTRAINT ck_orders_wa_source CHECK (order_source <> 'whatsapp' OR customer_wa IS NOT NULL),
  CONSTRAINT ck_orders_qr_source CHECK (order_source <> 'qr_table'
                                        OR (table_id IS NOT NULL AND guest_token IS NOT NULL AND order_type = 'dine_in')),
  CONSTRAINT ck_orders_table_dine_in CHECK (table_id IS NULL OR order_type = 'dine_in'),
  -- Tahapan harus berurutan (pengaman terakhir; pesan ramah ada di trigger)
  CONSTRAINT ck_orders_queue_pair    CHECK ((queue_number IS NULL) = (queued_at IS NULL)),
  CONSTRAINT ck_orders_prepay        CHECK (order_source = 'qr_table' OR queued_at IS NOT NULL),
  CONSTRAINT ck_orders_flow CHECK (
        (queued_at     IS NULL OR queued_at >= created_at)
    AND (processing_at IS NULL OR (queued_at     IS NOT NULL AND processing_at >= queued_at))
    AND (ready_at      IS NULL OR (processing_at IS NOT NULL AND ready_at      >= processing_at))
    AND (completed_at  IS NULL OR (ready_at      IS NOT NULL AND completed_at  >= ready_at))),
  CONSTRAINT ck_orders_cancel        CHECK (cancelled_at IS NULL OR (ready_at IS NULL AND completed_at IS NULL)),
  CONSTRAINT ck_orders_cancel_fields CHECK (cancelled_at IS NOT NULL OR (cancelled_by IS NULL AND cancel_reason IS NULL))
);
-- Papan antrean hari ini: hanya pesanan aktif yang di-index (kecil & cepat)
CREATE INDEX ix_orders_active_queue ON orders (business_date, queue_number)
  INCLUDE (order_type, customer_name, processing_at, ready_at)
  WHERE queued_at IS NOT NULL AND completed_at IS NULL AND cancelled_at IS NULL;
CREATE INDEX ix_orders_date        ON orders (business_date) INCLUDE (cancelled_at, order_source, order_type);
CREATE INDEX ix_orders_created_by  ON orders (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX ix_orders_table       ON orders (table_id, business_date) WHERE table_id IS NOT NULL;
CREATE INDEX ix_orders_guest       ON orders (guest_token, business_date) WHERE guest_token IS NOT NULL;
CREATE INDEX ix_orders_awaiting_payment ON orders (table_id, created_at)
  WHERE queued_at IS NULL AND cancelled_at IS NULL;
CREATE UNIQUE INDEX uq_orders_client_request ON orders (client_request_id) WHERE client_request_id IS NOT NULL;

CREATE TABLE order_items (
  order_item_id  uuid          PRIMARY KEY DEFAULT uuidv7(),
  order_id       uuid          NOT NULL REFERENCES orders (order_id) ON DELETE CASCADE,
  menu_id        uuid          NOT NULL REFERENCES menus (menu_id) ON DELETE RESTRICT,
  quantity       smallint      NOT NULL,
  unit_price     integer       NOT NULL,            -- snapshot harga saat transaksi (bukan redundansi)
  subtotal       integer       GENERATED ALWAYS AS (quantity * unit_price) STORED,
  note           varchar(100),                      -- mis. "pedas", "sambal pisah"
  created_at     timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT ck_order_items_qty   CHECK (quantity BETWEEN 1 AND 99),
  CONSTRAINT ck_order_items_price CHECK (unit_price > 0)
);
CREATE INDEX ix_order_items_order ON order_items (order_id);
CREATE INDEX ix_order_items_menu  ON order_items (menu_id) INCLUDE (quantity, subtotal);

CREATE TABLE payments (
  payment_id          uuid          PRIMARY KEY DEFAULT uuidv7(),
  order_id            uuid          NOT NULL REFERENCES orders (order_id) ON DELETE RESTRICT,
  method              varchar(20)   NOT NULL,
  amount              integer       NOT NULL,
  gateway_provider    varchar(20),                  -- 'ngonlenin'
  gateway_ref         varchar(64),                  -- ID dari KITA (= payment_id), dikirim ke gateway SEBELUM
                                                    -- API dipanggil → webhook secepat apa pun pasti ketemu barisnya
  gateway_txn_id      varchar(100),                 -- ID transaksi dari sisi gateway
  payment_url         text,
  qr_content          text,
  expires_at          timestamptz,                  -- batas link dari gateway (info, bukan tahapan)
  -- tahapan (NULL = belum terjadi)
  created_at          timestamptz   NOT NULL DEFAULT now(),   -- dibuat (pending)
  paid_at             timestamptz,                  -- uang masuk
  failed_at           timestamptz,
  expired_at          timestamptz,
  cancelled_at        timestamptz,
  refund_required_at  timestamptz,                  -- uang masuk tapi pesanan batal / sudah lunas lewat link lain
  refunded_at         timestamptz,                  -- owner sudah mengembalikan dana
  updated_at          timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT ck_payments_method   CHECK (method IN ('cash', 'qris_manual', 'gateway')),
  CONSTRAINT ck_payments_amount   CHECK (amount > 0),
  CONSTRAINT ck_payments_gateway  CHECK (method <> 'gateway' OR (gateway_provider IS NOT NULL AND gateway_ref IS NOT NULL)),
  CONSTRAINT ck_payments_manual   CHECK (method = 'gateway' OR paid_at IS NOT NULL),   -- tunai/QRIS manual langsung lunas
  CONSTRAINT ck_payments_terminal CHECK (num_nonnulls(failed_at, expired_at, cancelled_at) <= 1),
  CONSTRAINT ck_payments_refund   CHECK ((refund_required_at IS NULL OR paid_at IS NOT NULL)
                                     AND (refunded_at IS NULL OR refund_required_at IS NOT NULL))
);
-- Maks 1 pembayaran LUNAS sah dan maks 1 link PENDING per pesanan (dobel bayar → refund_required_at)
CREATE UNIQUE INDEX uq_payments_one_paid ON payments (order_id)
  WHERE paid_at IS NOT NULL AND refund_required_at IS NULL;
CREATE UNIQUE INDEX uq_payments_one_pending ON payments (order_id)
  WHERE paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL;
CREATE UNIQUE INDEX uq_payments_gateway_ref ON payments (gateway_provider, gateway_ref) WHERE gateway_ref IS NOT NULL;
CREATE INDEX ix_payments_order      ON payments (order_id);
CREATE INDEX ix_payments_paid_at    ON payments (paid_at) INCLUDE (amount, order_id, method)
  WHERE paid_at IS NOT NULL AND refund_required_at IS NULL;
CREATE INDEX ix_payments_refund_due ON payments (refund_required_at)
  WHERE refund_required_at IS NOT NULL AND refunded_at IS NULL;

-- Log mentah SETIAP kabar dari gateway (webhook, cek status/polling, job sistem).
-- Append-only. Idempotensi: event sama diterima 2x → diproses sekali (UQ provider + dedupe_key).
-- reported_status disimpan apa adanya (teks dari gateway) — ini data mentah, bukan status kita.
CREATE TABLE payment_events (
  event_id          uuid          PRIMARY KEY DEFAULT uuidv7(),
  payment_id        uuid          REFERENCES payments (payment_id) ON DELETE SET NULL,  -- NULL = ref tidak dikenal
  gateway_provider  varchar(20)   NOT NULL,
  gateway_ref       varchar(64)   NOT NULL,
  dedupe_key        varchar(128)  NOT NULL,         -- event id dari gateway, atau hash isi event
  source            varchar(20)   NOT NULL,
  reported_status   varchar(40)   NOT NULL,         -- status MENTAH dari gateway
  mapped_outcome    varchar(20)   NOT NULL,         -- hasil mapping back-end: tahap mana yang dilaporkan
  reported_amount   integer,
  signature_valid   boolean       NOT NULL,         -- diverifikasi back-end pakai secret key
  payload           jsonb,
  result            varchar(30),                    -- NULL = sedang diproses
  received_at       timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT uq_payment_events_dedupe UNIQUE (gateway_provider, dedupe_key),
  CONSTRAINT ck_payment_events_source CHECK (source IN ('webhook', 'status_check', 'system', 'manual')),
  CONSTRAINT ck_payment_events_outcome CHECK (mapped_outcome IN ('pending', 'paid', 'failed', 'expired', 'cancelled')),
  CONSTRAINT ck_payment_events_result CHECK (result IN (
    'applied', 'applied_late', 'refund_required', 'no_change', 'ignored_stale', 'ignored_final',
    'amount_mismatch', 'invalid_signature', 'unknown_payment'))
);
CREATE INDEX ix_payment_events_payment ON payment_events (payment_id, received_at);
CREATE INDEX ix_payment_events_problem ON payment_events (received_at)
  WHERE result IN ('amount_mismatch', 'invalid_signature', 'unknown_payment', 'refund_required');

CREATE TABLE order_condiment_checks (               -- junction orders × condiments (PK komposit)
  order_id      uuid         NOT NULL REFERENCES orders (order_id) ON DELETE CASCADE,
  condiment_id  uuid         NOT NULL REFERENCES condiments (condiment_id) ON DELETE RESTRICT,
  packed_at     timestamptz,                        -- NULL = belum dimasukkan ke kantong
  packed_by     uuid         REFERENCES users (user_id) ON DELETE SET NULL,
  PRIMARY KEY (order_id, condiment_id),
  CONSTRAINT ck_condiment_packed_by CHECK (packed_by IS NULL OR packed_at IS NOT NULL)
);
CREATE INDEX ix_condiment_checks_condiment ON order_condiment_checks (condiment_id);

CREATE TABLE wa_messages (
  message_id         uuid          PRIMARY KEY DEFAULT uuidv7(),
  wa_message_id      varchar(128)  NOT NULL,        -- id dari Meta (wamid.*) → webhook retry tidak dobel
  direction          varchar(10)   NOT NULL,
  wa_phone           varchar(16)   NOT NULL,
  body               text          NOT NULL,
  intent             varchar(20),                   -- hasil model (inbound saja)
  intent_confidence  numeric(4,3),
  order_id           uuid          REFERENCES orders (order_id) ON DELETE SET NULL,
  created_at         timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT uq_wa_messages_wamid UNIQUE (wa_message_id),
  CONSTRAINT ck_wa_direction CHECK (direction IN ('inbound', 'outbound')),
  CONSTRAINT ck_wa_intent CHECK (intent IS NULL OR intent IN ('ask_menu', 'place_order', 'check_queue', 'other')),
  CONSTRAINT ck_wa_phone CHECK (wa_phone ~ '^62[0-9]{8,13}$'),
  CONSTRAINT ck_wa_confidence CHECK (intent_confidence IS NULL OR intent_confidence BETWEEN 0 AND 1),
  CONSTRAINT ck_wa_intent_inbound CHECK (direction = 'inbound' OR intent IS NULL)
);
CREATE INDEX ix_wa_messages_phone ON wa_messages (wa_phone, created_at DESC);
CREATE INDEX ix_wa_messages_order ON wa_messages (order_id) WHERE order_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- 3. TRIGGER INTEGRITAS
--    Semua trigger bisa dilewati saat bulk-load data dummy historis dengan:
--      SET LOCAL app.bulk_load = 'on';
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION is_bulk_load() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('app.bulk_load', true), '') = 'on' $$;

-- Nomor antrean atomik (dipakai create_order & trigger pembayaran QR).
CREATE OR REPLACE FUNCTION next_queue_number(p_date date) RETURNS integer
LANGUAGE sql AS $$
  INSERT INTO daily_queue_counters AS c (queue_date, last_number)
  VALUES (p_date, 1)
  ON CONFLICT (queue_date) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number
$$;

CREATE OR REPLACE FUNCTION has_valid_payment(p_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM payments
                 WHERE order_id = p_order_id AND paid_at IS NOT NULL AND refund_required_at IS NULL)
$$;

-- 3a. updated_at otomatis
CREATE OR REPLACE FUNCTION trg_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER t_users_updated        BEFORE UPDATE ON users         FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_menus_updated        BEFORE UPDATE ON menus         FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_tables_updated       BEFORE UPDATE ON dining_tables FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_daily_stocks_updated BEFORE UPDATE ON daily_stocks  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_orders_updated       BEFORE UPDATE ON orders        FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_payments_updated     BEFORE UPDATE ON payments      FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER t_queue_updated        BEFORE UPDATE ON daily_queue_counters FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- 3b. total_amount = SUM(subtotal) → tidak mungkin tidak sinkron
CREATE OR REPLACE FUNCTION trg_order_items_sync_total() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_order_ids uuid[];
BEGIN
  IF is_bulk_load() THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT array_agg(DISTINCT order_id) INTO v_order_ids FROM new_rows;
  ELSIF TG_OP = 'DELETE' THEN
    SELECT array_agg(DISTINCT order_id) INTO v_order_ids FROM old_rows;
  ELSE
    SELECT array_agg(DISTINCT order_id) INTO v_order_ids
    FROM (SELECT order_id FROM new_rows UNION SELECT order_id FROM old_rows) s;
  END IF;
  UPDATE orders o
     SET total_amount = coalesce((SELECT sum(subtotal) FROM order_items i WHERE i.order_id = o.order_id), 0)
   WHERE o.order_id = ANY (v_order_ids);
  RETURN NULL;
END $$;

CREATE TRIGGER t_order_items_total_ins AFTER INSERT ON order_items
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();
CREATE TRIGGER t_order_items_total_upd AFTER UPDATE ON order_items
  REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();
CREATE TRIGGER t_order_items_total_del AFTER DELETE ON order_items
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();

-- 3c. Item hanya boleh diubah sebelum dimasak, belum batal, dan belum ada pembayaran pending/lunas
CREATE OR REPLACE FUNCTION trg_order_items_lock() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_o      orders;
  v_order  uuid := coalesce(NEW.order_id, OLD.order_id);
BEGIN
  IF is_bulk_load() THEN RETURN coalesce(NEW, OLD); END IF;
  SELECT * INTO v_o FROM orders WHERE order_id = v_order;
  IF NOT FOUND THEN RETURN coalesce(NEW, OLD); END IF;          -- order sedang dihapus (cascade)
  IF v_o.processing_at IS NOT NULL OR v_o.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Item pesanan tidak bisa diubah, pesanan sudah diproses / dibatalkan'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM payments p
             WHERE p.order_id = v_order
               AND p.failed_at IS NULL AND p.expired_at IS NULL AND p.cancelled_at IS NULL) THEN
    RAISE EXCEPTION 'Item tidak bisa diubah, pesanan sudah punya pembayaran aktif'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;

CREATE TRIGGER t_order_items_lock BEFORE INSERT OR UPDATE OR DELETE ON order_items
  FOR EACH ROW EXECUTE FUNCTION trg_order_items_lock();

-- 3d. Tahapan pesanan: timestamp hanya boleh DIISI sekali, berurutan, dengan aturan bisnis.
--     (CHECK ck_orders_flow adalah pengaman terakhir; trigger ini memberi pesan yang jelas.)
CREATE OR REPLACE FUNCTION trg_orders_lifecycle_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF is_bulk_load() THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF num_nonnulls(NEW.processing_at, NEW.ready_at, NEW.completed_at, NEW.cancelled_at) > 0 THEN
      RAISE EXCEPTION 'Pesanan baru hanya boleh masuk antrean / menunggu bayar' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;

  -- Sekali terisi tidak bisa diubah / dikosongkan
  IF (OLD.queued_at     IS NOT NULL AND NEW.queued_at     IS DISTINCT FROM OLD.queued_at)
  OR (OLD.processing_at IS NOT NULL AND NEW.processing_at IS DISTINCT FROM OLD.processing_at)
  OR (OLD.ready_at      IS NOT NULL AND NEW.ready_at      IS DISTINCT FROM OLD.ready_at)
  OR (OLD.completed_at  IS NOT NULL AND NEW.completed_at  IS DISTINCT FROM OLD.completed_at)
  OR (OLD.cancelled_at  IS NOT NULL AND NEW.cancelled_at  IS DISTINCT FROM OLD.cancelled_at)
  OR (OLD.queue_number  IS NOT NULL AND NEW.queue_number  IS DISTINCT FROM OLD.queue_number) THEN
    RAISE EXCEPTION 'Tahapan yang sudah tercatat tidak bisa diubah' USING ERRCODE = 'check_violation';
  END IF;

  -- Pesanan final (selesai / batal) tidak bisa maju lagi
  IF (OLD.completed_at IS NOT NULL OR OLD.cancelled_at IS NOT NULL)
     AND num_nonnulls(NEW.queued_at, NEW.processing_at, NEW.ready_at, NEW.completed_at, NEW.cancelled_at)
       > num_nonnulls(OLD.queued_at, OLD.processing_at, OLD.ready_at, OLD.completed_at, OLD.cancelled_at) THEN
    RAISE EXCEPTION 'Pesanan sudah % dan tidak bisa diubah lagi',
      CASE WHEN OLD.completed_at IS NOT NULL THEN 'selesai' ELSE 'dibatalkan' END USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.queued_at IS NULL AND NEW.queued_at IS NOT NULL AND NOT has_valid_payment(NEW.order_id) THEN
    RAISE EXCEPTION 'Pesanan belum lunas, tidak bisa masuk antrean' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.processing_at IS NULL AND NEW.processing_at IS NOT NULL AND NEW.queued_at IS NULL THEN
    RAISE EXCEPTION 'Pesanan belum masuk antrean (belum lunas)' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.ready_at IS NULL AND NEW.ready_at IS NOT NULL AND NEW.processing_at IS NULL THEN
    RAISE EXCEPTION 'Pesanan belum diproses, tidak bisa langsung siap' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL THEN
    IF NEW.ready_at IS NULL THEN
      RAISE EXCEPTION 'Pesanan belum siap, tidak bisa diselesaikan' USING ERRCODE = 'check_violation';
    END IF;
    IF NOT has_valid_payment(NEW.order_id) THEN
      RAISE EXCEPTION 'Pesanan belum lunas, tidak bisa diselesaikan' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL THEN
    IF NEW.ready_at IS NOT NULL THEN
      RAISE EXCEPTION 'Pesanan sudah siap, tidak bisa dibatalkan' USING ERRCODE = 'check_violation';
    END IF;
    IF has_valid_payment(NEW.order_id) THEN
      RAISE EXCEPTION 'Pesanan sudah lunas, tidak bisa dibatalkan (refund di luar cakupan MVP)'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER t_orders_lifecycle_guard BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION trg_orders_lifecycle_guard();

-- 3e. Saat pesanan batal (dari mana pun): kembalikan stok + batalkan link bayar pending
CREATE OR REPLACE FUNCTION trg_orders_on_cancel() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF is_bulk_load() THEN RETURN NULL; END IF;
  UPDATE daily_stocks s
     SET remaining_stock = s.remaining_stock + agg.qty
    FROM (SELECT menu_id, sum(quantity)::int AS qty FROM order_items
           WHERE order_id = NEW.order_id GROUP BY menu_id) agg
   WHERE s.menu_id = agg.menu_id AND s.stock_date = OLD.business_date;
  UPDATE payments SET cancelled_at = NEW.cancelled_at
   WHERE order_id = NEW.order_id
     AND paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL;
  RETURN NULL;
END $$;

CREATE TRIGGER t_orders_on_cancel AFTER UPDATE OF cancelled_at ON orders
  FOR EACH ROW WHEN (OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL)
  EXECUTE FUNCTION trg_orders_on_cancel();

-- 3f. Pembayaran: timestamp tahapan hanya boleh diisi sekali; nominal = total pesanan
CREATE OR REPLACE FUNCTION trg_payments_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_total integer;
BEGIN
  IF is_bulk_load() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND (
       (OLD.paid_at            IS NOT NULL AND NEW.paid_at            IS DISTINCT FROM OLD.paid_at)
    OR (OLD.failed_at          IS NOT NULL AND NEW.failed_at          IS DISTINCT FROM OLD.failed_at)
    OR (OLD.expired_at         IS NOT NULL AND NEW.expired_at         IS DISTINCT FROM OLD.expired_at)
    OR (OLD.cancelled_at       IS NOT NULL AND NEW.cancelled_at       IS DISTINCT FROM OLD.cancelled_at)
    OR (OLD.refund_required_at IS NOT NULL AND NEW.refund_required_at IS DISTINCT FROM OLD.refund_required_at)
    OR (OLD.refunded_at        IS NOT NULL AND NEW.refunded_at        IS DISTINCT FROM OLD.refunded_at)) THEN
    RAISE EXCEPTION 'Tahapan pembayaran yang sudah tercatat tidak bisa diubah' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' OR NEW.amount IS DISTINCT FROM OLD.amount THEN
    SELECT total_amount INTO v_total FROM orders WHERE order_id = NEW.order_id;
    IF NEW.amount <> v_total THEN
      RAISE EXCEPTION 'Nominal pembayaran (%) tidak sama dengan total pesanan (%)', NEW.amount, v_total
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER t_payments_guard BEFORE INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION trg_payments_guard();

-- 3g. QR meja wajib bayar dulu: begitu pembayaran lunas sah (webhook gateway ATAU kasir
--     mencatat tunai/QRIS), pesanan yang belum antre otomatis dapat nomor & queued_at.
--     Nomor diambil SAAT LUNAS → urutan antrean = urutan bayar, bukan urutan klik.
CREATE OR REPLACE FUNCTION trg_payments_queue_order() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_date date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
  IF is_bulk_load() THEN RETURN NULL; END IF;
  UPDATE orders
     SET business_date = v_date,
         queue_number  = next_queue_number(v_date),
         queued_at     = greatest(NEW.paid_at, created_at)
   WHERE order_id = NEW.order_id AND queued_at IS NULL AND cancelled_at IS NULL;
  RETURN NULL;
END $$;

CREATE TRIGGER t_payments_queue_order AFTER INSERT OR UPDATE OF paid_at ON payments
  FOR EACH ROW WHEN (NEW.paid_at IS NOT NULL AND NEW.refund_required_at IS NULL)
  EXECUTE FUNCTION trg_payments_queue_order();

-- ---------------------------------------------------------------------
-- 4. KOMENTAR (terbaca di pgAdmin / DBeaver / Neon console)
-- ---------------------------------------------------------------------
COMMENT ON TABLE users                  IS 'Akun internal: owner & kasir';
COMMENT ON TABLE menu_categories        IS 'Kategori menu: Taichan, Minuman, Karbo, Tambahan';
COMMENT ON TABLE menus                  IS 'Master menu & harga terkini (sumber: IG @taichankating)';
COMMENT ON TABLE daily_stocks           IS 'OPSIONAL – stok harian per menu, dikurangi atomik oleh create_order()';
COMMENT ON TABLE condiments             IS 'Master pelengkap bungkus (sambal, jeruk nipis, dst.)';
COMMENT ON TABLE dining_tables          IS 'Meja + token QR untuk pesan mandiri tanpa login';
COMMENT ON TABLE daily_queue_counters   IS 'Counter nomor antrean per tanggal bisnis (WIB)';
COMMENT ON TABLE orders                 IS 'Header pesanan + antrean; tahapan = kolom *_at (status diturunkan frontend)';
COMMENT ON TABLE order_items            IS 'Detail item pesanan dengan snapshot harga';
COMMENT ON TABLE payments               IS 'Percobaan pembayaran; tahapan = kolom *_at; maks 1 lunas & 1 pending per pesanan';
COMMENT ON TABLE payment_events         IS 'Log mentah kabar gateway (webhook/polling) — idempotensi & audit';
COMMENT ON TABLE order_condiment_checks IS 'Checklist pelengkap per pesanan bungkus/pick-up';
COMMENT ON TABLE wa_messages            IS 'Log pesan WhatsApp + hasil prediksi intent';
COMMENT ON COLUMN orders.business_date  IS 'Tanggal operasional WIB; juga tanggal antrean';
COMMENT ON COLUMN orders.total_amount   IS 'Turunan SUM(order_items.subtotal), dijaga trigger';
COMMENT ON COLUMN orders.guest_token    IS 'ID perangkat pembeli QR (localStorage), pengganti akun';
COMMENT ON COLUMN orders.client_request_id IS 'Idempotency key dari front-end; submit ulang mengembalikan pesanan yang sama';
COMMENT ON COLUMN order_items.unit_price IS 'Harga saat transaksi; tidak ikut berubah bila harga menu naik';
COMMENT ON COLUMN payments.gateway_ref  IS '= payment_id; dikirim ke gateway sebagai merchant ref sebelum API dipanggil';

COMMIT;


-- =====================================================================
-- Taichan Kating — View & query siap pakai (FS + DS)
-- File : 03_views.sql
-- View hanya membaca. Rekap dihitung dari transaksi, tidak disimpan ulang.
-- View mengembalikan kolom *_at; frontend yang menurunkan status (docs §4).
-- =====================================================================

BEGIN;

-- Papan antrean karyawan (pakai partial index ix_orders_active_queue)
CREATE OR REPLACE VIEW v_queue_board AS
SELECT o.order_id,
       o.business_date,
       o.queue_number,
       o.customer_name,
       o.order_source,
       o.order_type,
       o.total_amount,
       t.table_code,                                  -- NULL jika bukan pesanan meja
       o.queued_at,
       o.processing_at,
       o.ready_at,
       (SELECT p.paid_at FROM payments p
         WHERE p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL) AS paid_at
FROM orders o
LEFT JOIN dining_tables t ON t.table_id = o.table_id
WHERE o.queued_at IS NOT NULL AND o.completed_at IS NULL AND o.cancelled_at IS NULL;

-- Rekap penjualan harian (owner). Hanya pembayaran lunas sah (bukan refund) dari pesanan tidak batal.
-- Maks 1 pembayaran lunas sah per pesanan → JOIN tidak menggandakan baris.
CREATE OR REPLACE VIEW v_daily_sales AS
SELECT o.business_date,
       count(*)::int                                                   AS transaction_count,
       sum(p.amount)::bigint                                           AS total_sales,
       round(avg(p.amount))::int                                       AS avg_transaction,
       count(*) FILTER (WHERE o.order_source = 'cashier')::int         AS trx_cashier,
       count(*) FILTER (WHERE o.order_source = 'whatsapp')::int        AS trx_whatsapp,
       count(*) FILTER (WHERE o.order_source = 'qr_table')::int        AS trx_qr_table,
       count(*) FILTER (WHERE o.order_type = 'dine_in')::int           AS trx_dine_in,
       count(*) FILTER (WHERE o.order_type = 'takeaway')::int          AS trx_takeaway,
       count(*) FILTER (WHERE o.order_type = 'gojek_pickup')::int      AS trx_gojek,
       coalesce(sum(p.amount) FILTER (WHERE p.method = 'cash'), 0)::bigint        AS total_cash,
       coalesce(sum(p.amount) FILTER (WHERE p.method = 'qris_manual'), 0)::bigint AS total_qris,
       coalesce(sum(p.amount) FILTER (WHERE p.method = 'gateway'), 0)::bigint     AS total_gateway
FROM orders o
JOIN payments p ON p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL
WHERE o.cancelled_at IS NULL
GROUP BY o.business_date;

-- Penjualan per menu per hari (menu terlaris)
CREATE OR REPLACE VIEW v_menu_sales_daily AS
SELECT o.business_date,
       m.menu_id,
       m.name                   AS menu_name,
       c.name                   AS category,
       sum(i.quantity)::int     AS qty_sold,
       sum(i.subtotal)::bigint  AS revenue
FROM orders o
JOIN payments p        ON p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL
JOIN order_items i     ON i.order_id = o.order_id
JOIN menus m           ON m.menu_id = i.menu_id
JOIN menu_categories c ON c.category_id = m.category_id
WHERE o.cancelled_at IS NULL
GROUP BY o.business_date, m.menu_id, m.name, c.name;

-- Durasi tiap tahap (menit) langsung dari kolom *_at
CREATE OR REPLACE VIEW v_order_lead_time AS
SELECT o.order_id,
       o.business_date,
       o.order_source,
       o.order_type,
       o.created_at,
       round(extract(epoch FROM o.queued_at    - o.created_at)    / 60.0, 1) AS min_awaiting_payment,
       round(extract(epoch FROM o.ready_at     - o.queued_at)     / 60.0, 1) AS min_queue_to_ready,
       round(extract(epoch FROM o.completed_at - o.ready_at)      / 60.0, 1) AS min_ready_to_completed
FROM orders o
WHERE o.cancelled_at IS NULL;

-- Masalah pembayaran yang perlu dicek owner (rekonsiliasi dengan dashboard Ngonlenin)
CREATE OR REPLACE VIEW v_payment_issues AS
SELECT 'refund_required'::text AS issue, p.payment_id, p.order_id, p.gateway_ref, p.gateway_txn_id,
       p.amount, NULL::integer AS reported_amount, p.refund_required_at AS occurred_at,
       'Uang masuk tapi pesanan sudah batal / sudah lunas → refund atau buat ulang pesanan'::text AS note
FROM payments p WHERE p.refund_required_at IS NOT NULL AND p.refunded_at IS NULL
UNION ALL
SELECT e.result, e.payment_id, p.order_id, e.gateway_ref, NULL, p.amount, e.reported_amount, e.received_at,
       CASE e.result
         WHEN 'amount_mismatch'   THEN 'Nominal dari gateway berbeda dengan tagihan'
         WHEN 'invalid_signature' THEN 'Signature webhook tidak valid (kemungkinan palsu)'
         WHEN 'unknown_payment'   THEN 'Ref transaksi tidak ditemukan di database'
       END
FROM payment_events e
LEFT JOIN payments p ON p.payment_id = e.payment_id
WHERE e.result IN ('amount_mismatch', 'invalid_signature', 'unknown_payment');

COMMIT;
