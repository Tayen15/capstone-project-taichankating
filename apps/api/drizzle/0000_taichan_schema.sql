-- Skema Taichan Kating: tabel, trigger integritas, fungsi transaksi, dan view.
-- Asal: taichan_kating_full.sql (01_schema + 02_functions + 03_views), tanpa data.
-- Seed master & data dummy ada di apps/api/seed/*.sql (bun run db:seed).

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
--> statement-breakpoint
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
--> statement-breakpoint
CREATE UNIQUE INDEX uq_users_username ON users (username);
--> statement-breakpoint
CREATE TABLE menu_categories (
  category_id  uuid         PRIMARY KEY DEFAULT uuidv7(),
  name         varchar(40)  NOT NULL,
  sort_order   smallint     NOT NULL DEFAULT 0,
  created_at   timestamptz  NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX uq_menu_categories_name ON menu_categories (lower(name));
--> statement-breakpoint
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
--> statement-breakpoint
CREATE UNIQUE INDEX uq_menus_name ON menus (lower(name));
--> statement-breakpoint
CREATE INDEX ix_menus_category ON menus (category_id) WHERE deactivated_at IS NULL;
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX ix_daily_stocks_date ON daily_stocks (stock_date);
--> statement-breakpoint
CREATE TABLE condiments (                            -- master checklist pelengkap bungkus (fitur tambahan)
  condiment_id    uuid         PRIMARY KEY DEFAULT uuidv7(),
  name            varchar(40)  NOT NULL,
  deactivated_at  timestamptz,
  created_at      timestamptz  NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX uq_condiments_name ON condiments (lower(name));
--> statement-breakpoint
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
--> statement-breakpoint
CREATE UNIQUE INDEX uq_dining_tables_code  ON dining_tables (table_code);
--> statement-breakpoint
CREATE UNIQUE INDEX uq_dining_tables_token ON dining_tables (qr_token);
--> statement-breakpoint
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
--> statement-breakpoint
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
--> statement-breakpoint
-- Papan antrean hari ini: hanya pesanan aktif yang di-index (kecil & cepat)
CREATE INDEX ix_orders_active_queue ON orders (business_date, queue_number)
  INCLUDE (order_type, customer_name, processing_at, ready_at)
  WHERE queued_at IS NOT NULL AND completed_at IS NULL AND cancelled_at IS NULL;
--> statement-breakpoint
CREATE INDEX ix_orders_date        ON orders (business_date) INCLUDE (cancelled_at, order_source, order_type);
--> statement-breakpoint
CREATE INDEX ix_orders_created_by  ON orders (created_by) WHERE created_by IS NOT NULL;
--> statement-breakpoint
CREATE INDEX ix_orders_table       ON orders (table_id, business_date) WHERE table_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX ix_orders_guest       ON orders (guest_token, business_date) WHERE guest_token IS NOT NULL;
--> statement-breakpoint
CREATE INDEX ix_orders_awaiting_payment ON orders (table_id, created_at)
  WHERE queued_at IS NULL AND cancelled_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX uq_orders_client_request ON orders (client_request_id) WHERE client_request_id IS NOT NULL;
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX ix_order_items_order ON order_items (order_id);
--> statement-breakpoint
CREATE INDEX ix_order_items_menu  ON order_items (menu_id) INCLUDE (quantity, subtotal);
--> statement-breakpoint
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
--> statement-breakpoint
-- Maks 1 pembayaran LUNAS sah dan maks 1 link PENDING per pesanan (dobel bayar → refund_required_at)
CREATE UNIQUE INDEX uq_payments_one_paid ON payments (order_id)
  WHERE paid_at IS NOT NULL AND refund_required_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX uq_payments_one_pending ON payments (order_id)
  WHERE paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX uq_payments_gateway_ref ON payments (gateway_provider, gateway_ref) WHERE gateway_ref IS NOT NULL;
--> statement-breakpoint
CREATE INDEX ix_payments_order      ON payments (order_id);
--> statement-breakpoint
CREATE INDEX ix_payments_paid_at    ON payments (paid_at) INCLUDE (amount, order_id, method)
  WHERE paid_at IS NOT NULL AND refund_required_at IS NULL;
--> statement-breakpoint
CREATE INDEX ix_payments_refund_due ON payments (refund_required_at)
  WHERE refund_required_at IS NOT NULL AND refunded_at IS NULL;
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX ix_payment_events_payment ON payment_events (payment_id, received_at);
--> statement-breakpoint
CREATE INDEX ix_payment_events_problem ON payment_events (received_at)
  WHERE result IN ('amount_mismatch', 'invalid_signature', 'unknown_payment', 'refund_required');
--> statement-breakpoint
CREATE TABLE order_condiment_checks (               -- junction orders × condiments (PK komposit)
  order_id      uuid         NOT NULL REFERENCES orders (order_id) ON DELETE CASCADE,
  condiment_id  uuid         NOT NULL REFERENCES condiments (condiment_id) ON DELETE RESTRICT,
  packed_at     timestamptz,                        -- NULL = belum dimasukkan ke kantong
  packed_by     uuid         REFERENCES users (user_id) ON DELETE SET NULL,
  PRIMARY KEY (order_id, condiment_id),
  CONSTRAINT ck_condiment_packed_by CHECK (packed_by IS NULL OR packed_at IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX ix_condiment_checks_condiment ON order_condiment_checks (condiment_id);
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX ix_wa_messages_phone ON wa_messages (wa_phone, created_at DESC);
--> statement-breakpoint
CREATE INDEX ix_wa_messages_order ON wa_messages (order_id) WHERE order_id IS NOT NULL;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- 3. TRIGGER INTEGRITAS
--    Semua trigger bisa dilewati saat bulk-load data dummy historis dengan:
--      SET LOCAL app.bulk_load = 'on';
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION is_bulk_load() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('app.bulk_load', true), '') = 'on' $$;
--> statement-breakpoint
-- Nomor antrean atomik (dipakai create_order & trigger pembayaran QR).
CREATE OR REPLACE FUNCTION next_queue_number(p_date date) RETURNS integer
LANGUAGE sql AS $$
  INSERT INTO daily_queue_counters AS c (queue_date, last_number)
  VALUES (p_date, 1)
  ON CONFLICT (queue_date) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION has_valid_payment(p_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM payments
                 WHERE order_id = p_order_id AND paid_at IS NOT NULL AND refund_required_at IS NULL)
$$;
--> statement-breakpoint
-- 3a. updated_at otomatis
CREATE OR REPLACE FUNCTION trg_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER t_users_updated        BEFORE UPDATE ON users         FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_menus_updated        BEFORE UPDATE ON menus         FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_tables_updated       BEFORE UPDATE ON dining_tables FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_daily_stocks_updated BEFORE UPDATE ON daily_stocks  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_orders_updated       BEFORE UPDATE ON orders        FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_payments_updated     BEFORE UPDATE ON payments      FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
CREATE TRIGGER t_queue_updated        BEFORE UPDATE ON daily_queue_counters FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_order_items_total_ins AFTER INSERT ON order_items
  REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();
--> statement-breakpoint
CREATE TRIGGER t_order_items_total_upd AFTER UPDATE ON order_items
  REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();
--> statement-breakpoint
CREATE TRIGGER t_order_items_total_del AFTER DELETE ON order_items
  REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION trg_order_items_sync_total();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_order_items_lock BEFORE INSERT OR UPDATE OR DELETE ON order_items
  FOR EACH ROW EXECUTE FUNCTION trg_order_items_lock();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_orders_lifecycle_guard BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION trg_orders_lifecycle_guard();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_orders_on_cancel AFTER UPDATE OF cancelled_at ON orders
  FOR EACH ROW WHEN (OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL)
  EXECUTE FUNCTION trg_orders_on_cancel();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_payments_guard BEFORE INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION trg_payments_guard();
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER t_payments_queue_order AFTER INSERT OR UPDATE OF paid_at ON payments
  FOR EACH ROW WHEN (NEW.paid_at IS NOT NULL AND NEW.refund_required_at IS NULL)
  EXECUTE FUNCTION trg_payments_queue_order();
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- 4. KOMENTAR (terbaca di pgAdmin / DBeaver / Neon console)
-- ---------------------------------------------------------------------
COMMENT ON TABLE users                  IS 'Akun internal: owner & kasir';
--> statement-breakpoint
COMMENT ON TABLE menu_categories        IS 'Kategori menu: Taichan, Minuman, Karbo, Tambahan';
--> statement-breakpoint
COMMENT ON TABLE menus                  IS 'Master menu & harga terkini (sumber: IG @taichankating)';
--> statement-breakpoint
COMMENT ON TABLE daily_stocks           IS 'OPSIONAL – stok harian per menu, dikurangi atomik oleh create_order()';
--> statement-breakpoint
COMMENT ON TABLE condiments             IS 'Master pelengkap bungkus (sambal, jeruk nipis, dst.)';
--> statement-breakpoint
COMMENT ON TABLE dining_tables          IS 'Meja + token QR untuk pesan mandiri tanpa login';
--> statement-breakpoint
COMMENT ON TABLE daily_queue_counters   IS 'Counter nomor antrean per tanggal bisnis (WIB)';
--> statement-breakpoint
COMMENT ON TABLE orders                 IS 'Header pesanan + antrean; tahapan = kolom *_at (status diturunkan frontend)';
--> statement-breakpoint
COMMENT ON TABLE order_items            IS 'Detail item pesanan dengan snapshot harga';
--> statement-breakpoint
COMMENT ON TABLE payments               IS 'Percobaan pembayaran; tahapan = kolom *_at; maks 1 lunas & 1 pending per pesanan';
--> statement-breakpoint
COMMENT ON TABLE payment_events         IS 'Log mentah kabar gateway (webhook/polling) — idempotensi & audit';
--> statement-breakpoint
COMMENT ON TABLE order_condiment_checks IS 'Checklist pelengkap per pesanan bungkus/pick-up';
--> statement-breakpoint
COMMENT ON TABLE wa_messages            IS 'Log pesan WhatsApp + hasil prediksi intent';
--> statement-breakpoint
COMMENT ON COLUMN orders.business_date  IS 'Tanggal operasional WIB; juga tanggal antrean';
--> statement-breakpoint
COMMENT ON COLUMN orders.total_amount   IS 'Turunan SUM(order_items.subtotal), dijaga trigger';
--> statement-breakpoint
COMMENT ON COLUMN orders.guest_token    IS 'ID perangkat pembeli QR (localStorage), pengganti akun';
--> statement-breakpoint
COMMENT ON COLUMN orders.client_request_id IS 'Idempotency key dari front-end; submit ulang mengembalikan pesanan yang sama';
--> statement-breakpoint
COMMENT ON COLUMN order_items.unit_price IS 'Harga saat transaksi; tidak ikut berubah bila harga menu naik';
--> statement-breakpoint
COMMENT ON COLUMN payments.gateway_ref  IS '= payment_id; dikirim ke gateway sebagai merchant ref sebelum API dipanggil';
--> statement-breakpoint
-- =====================================================================
-- Taichan Kating — Fungsi transaksi (dipanggil back-end Express)
-- File : 02_functions.sql
--
-- Prinsip anti-anomali:
--  * Satu aksi bisnis = satu fungsi = satu transaksi (atomik, all-or-nothing).
--  * Tahapan = mengisi kolom *_at (sekali isi, tidak bisa diubah — dijaga trigger).
--  * Nomor antrean dari counter ber-row-lock (UPSERT ... RETURNING) → tanpa race.
--  * Stok dikurangi dengan UPDATE bersyarat (remaining >= qty), urut menu_id → tanpa oversell & deadlock.
--  * Semua fungsi yang menyentuh pembayaran/tahapan pesanan mengunci baris ORDERS dulu, baru
--    PAYMENTS (urutan sama di mana pun) → webhook, polling, job kedaluwarsa, dan aksi kasir
--    pada pesanan yang sama berjalan BERGILIRAN, tidak saling menimpa, tidak deadlock.
--  * Webhook pembayaran & WhatsApp idempoten (kunci unik dedupe_key / wa_message_id).
--  * READ COMMITTED (default) cukup karena titik rawan dikunci per baris.
--
-- Status TIDAK dikembalikan sebagai kolom; fungsi mengembalikan kolom *_at,
-- frontend yang menurunkan status (aturan: docs/DATA_DICTIONARY.md §4).
-- =====================================================================


-- ---------------------------------------------------------------------
-- create_order: validasi item → kurangi stok (opsional) → nomor antrean → simpan
-- p_items: [{"menu_id":"<uuid>","quantity":2,"note":"pedas"}]
--      atau [{"menu_name":"Taichan Original","quantity":2}]   ← dipakai bot WA/Gemini
-- QR meja (qr_table) tidak langsung antre: queued_at & queue_number diisi saat lunas.
-- ---------------------------------------------------------------------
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
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- expire_stale_qr_orders: checkout QR yang ditinggal (tidak dibayar) dibatalkan → stok kembali.
-- Dipanggil otomatis oleh create_qr_order untuk meja itu; back-end juga sebaiknya
-- memanggilnya berkala (mis. tiap 5 menit) untuk semua meja.
-- Tidak menyentuh pesanan yang link bayarnya masih berlaku.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION expire_stale_qr_orders(
  p_minutes   integer DEFAULT 15,
  p_table_id  uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_count  integer := 0;
  r        record;
BEGIN
  -- Kunci ORDERS dulu (urutan sama dengan apply_payment_event). SKIP LOCKED: pesanan yang
  -- sedang diproses webhook dilewati, dicek lagi di putaran berikutnya → tidak ada tabrakan.
  FOR r IN
    SELECT o.order_id FROM orders o
    WHERE o.queued_at IS NULL AND o.cancelled_at IS NULL
      AND (p_table_id IS NULL OR o.table_id = p_table_id)
      AND o.created_at < now() - make_interval(mins => p_minutes)
    ORDER BY o.order_id
    FOR UPDATE OF o SKIP LOCKED
  LOOP
    CONTINUE WHEN EXISTS (                         -- link masih berlaku → pembeli mungkin sedang bayar
      SELECT 1 FROM payments p
      WHERE p.order_id = r.order_id
        AND p.paid_at IS NULL AND p.failed_at IS NULL AND p.expired_at IS NULL AND p.cancelled_at IS NULL
        AND coalesce(p.expires_at, 'infinity') > now());
    UPDATE orders
       SET cancelled_at = now(), cancel_reason = 'Tidak dibayar dalam ' || p_minutes || ' menit'
     WHERE order_id = r.order_id;                  -- trigger: stok kembali, link pending → cancelled_at
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END $$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- create_qr_order: pesan mandiri dari QR meja, TANPA LOGIN, WAJIB BAYAR DULU.
--   1. Pesanan disimpan dengan queued_at = NULL (belum punya nomor, tidak tampil di papan).
--   2. Back-end: create_payment(order_id, 'gateway') → API Ngonlenin → attach_gateway_checkout().
--      (Atau pembeli bayar tunai/QRIS di kasir → create_payment(order_id, 'cash').)
--   3. Saat lunas → trigger mengisi queue_number & queued_at.
-- Pengaman endpoint publik:
--  * qr_token valid & meja aktif; baris meja dikunci FOR UPDATE (cek batas & idempotensi tidak balapan)
--  * client_request_id: submit ganda → pesanan yang SAMA + link bayar yang sama (created = false)
--  * maks p_max_pending checkout belum dibayar per meja (yang basi dibatalkan dulu)
--  * harga selalu dari DB (create_order), bukan dari browser
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION create_qr_order(
  p_qr_token           text,
  p_items              jsonb,
  p_guest_token        uuid,
  p_client_request_id  uuid,
  p_customer_name      text DEFAULT NULL,
  p_notes              text DEFAULT NULL,
  p_max_pending        integer DEFAULT 3
)
RETURNS TABLE (order_id uuid, table_code varchar, queue_number integer, queued_at timestamptz,
               cancelled_at timestamptz, total_amount integer, payment_url text, created boolean)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_table    dining_tables;
  v_pending  integer;
  v_new      record;
BEGIN
  IF p_guest_token IS NULL OR p_client_request_id IS NULL THEN
    RAISE EXCEPTION 'guest_token dan client_request_id wajib dikirim' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_table FROM dining_tables t
  WHERE t.qr_token = p_qr_token AND t.deactivated_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR meja tidak valid atau sudah tidak aktif, silakan pesan ke kasir'
      USING ERRCODE = '22023';
  END IF;

  -- Idempotensi (dicek SETELAH lock → request kembar yang menunggu lock melihat hasil yang pertama)
  RETURN QUERY
    SELECT o.order_id, v_table.table_code, o.queue_number, o.queued_at, o.cancelled_at, o.total_amount,
           (SELECT p.payment_url FROM payments p
             WHERE p.order_id = o.order_id AND p.paid_at IS NULL AND p.failed_at IS NULL
               AND p.expired_at IS NULL AND p.cancelled_at IS NULL LIMIT 1),
           false
    FROM orders o WHERE o.client_request_id = p_client_request_id AND o.table_id = v_table.table_id;
  IF FOUND THEN RETURN; END IF;

  PERFORM expire_stale_qr_orders(15, v_table.table_id);

  SELECT count(*) INTO v_pending
  FROM orders o
  WHERE o.table_id = v_table.table_id AND o.queued_at IS NULL AND o.cancelled_at IS NULL;
  IF v_pending >= p_max_pending THEN
    RAISE EXCEPTION 'Meja % masih punya % pesanan menunggu pembayaran. Selesaikan pembayaran dulu atau tunggu 15 menit',
      v_table.table_code, v_pending USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO v_new FROM create_order(
    coalesce(nullif(btrim(p_customer_name), ''), 'Meja ' || v_table.table_code),
    'qr_table', 'dine_in', p_items,
    p_notes => p_notes, p_table_id => v_table.table_id,
    p_guest_token => p_guest_token, p_client_request_id => p_client_request_id);

  RETURN QUERY SELECT v_new.order_id, v_table.table_code, NULL::integer, NULL::timestamptz,
                      NULL::timestamptz, v_new.total_amount, NULL::text, true;
END $$;
--> statement-breakpoint
-- Daftar pesanan milik perangkat ini hari ini (halaman "Pesanan saya", tanpa login)
CREATE OR REPLACE FUNCTION get_guest_orders(p_guest_token uuid)
RETURNS TABLE (order_id uuid, table_code varchar, queue_number integer, total_amount integer,
               created_at timestamptz, queued_at timestamptz, processing_at timestamptz,
               ready_at timestamptz, completed_at timestamptz, cancelled_at timestamptz, paid_at timestamptz)
LANGUAGE sql STABLE AS $$
  SELECT o.order_id, t.table_code, o.queue_number, o.total_amount,
         o.created_at, o.queued_at, o.processing_at, o.ready_at, o.completed_at, o.cancelled_at,
         (SELECT p.paid_at FROM payments p
           WHERE p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL)
  FROM orders o
  LEFT JOIN dining_tables t ON t.table_id = o.table_id
  WHERE o.guest_token = p_guest_token
    AND o.business_date = (now() AT TIME ZONE 'Asia/Jakarta')::date
  ORDER BY o.created_at
$$;
--> statement-breakpoint
-- Ganti token QR satu meja (QR lama langsung tidak berlaku) → cetak ulang QR
CREATE OR REPLACE FUNCTION rotate_table_qr(p_table_id uuid)
RETURNS varchar
LANGUAGE sql AS $$
  UPDATE dining_tables SET qr_token = replace(gen_random_uuid()::text, '-', '')
  WHERE table_id = p_table_id
  RETURNING qr_token
$$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- set_order_stage: karyawan memajukan tahapan pesanan.
--   p_stage          : 'processing' | 'ready' | 'completed' | 'cancelled'
--   p_expected_stage : tahap TERAKHIR yang terlihat di layar user ('queued','processing','ready', …)
--                      → jika sudah diubah orang lain, ditolak (tidak ada lost update)
-- Idempoten: tahap yang sudah terisi tidak diubah (dikembalikan apa adanya).
-- Aturan urutan & lunas dijaga trigger t_orders_lifecycle_guard.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_order_stage(
  p_order_id        uuid,
  p_stage           text,
  p_user_id         uuid DEFAULT NULL,
  p_expected_stage  text DEFAULT NULL,
  p_reason          text DEFAULT NULL
)
RETURNS orders
LANGUAGE plpgsql AS $$
DECLARE
  v_o        orders;
  v_current  text;
BEGIN
  IF p_stage NOT IN ('processing', 'ready', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Tahap % tidak bisa diatur manual (antrean diatur otomatis oleh pembayaran)', p_stage
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_o FROM orders WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;

  v_current := CASE
    WHEN v_o.cancelled_at  IS NOT NULL THEN 'cancelled'
    WHEN v_o.completed_at  IS NOT NULL THEN 'completed'
    WHEN v_o.ready_at      IS NOT NULL THEN 'ready'
    WHEN v_o.processing_at IS NOT NULL THEN 'processing'
    WHEN v_o.queued_at     IS NOT NULL THEN 'queued'
    ELSE 'awaiting_payment' END;

  IF p_stage = v_current THEN
    RETURN v_o;                                     -- klik ulang → tidak ada perubahan
  END IF;
  IF p_expected_stage IS NOT NULL AND v_current <> p_expected_stage THEN
    RAISE EXCEPTION 'Pesanan sudah diubah pengguna lain (tahap sekarang: %)', v_current
      USING ERRCODE = 'serialization_failure';
  END IF;

  UPDATE orders SET
    processing_at = CASE WHEN p_stage = 'processing' THEN now() ELSE processing_at END,
    ready_at      = CASE WHEN p_stage = 'ready'      THEN now() ELSE ready_at END,
    completed_at  = CASE WHEN p_stage = 'completed'  THEN now() ELSE completed_at END,
    cancelled_at  = CASE WHEN p_stage = 'cancelled'  THEN now() ELSE cancelled_at END,
    cancelled_by  = CASE WHEN p_stage = 'cancelled'  THEN p_user_id ELSE cancelled_by END,
    cancel_reason = CASE WHEN p_stage = 'cancelled'  THEN nullif(btrim(p_reason), '') ELSE cancel_reason END
  WHERE order_id = p_order_id
  RETURNING * INTO v_o;
  RETURN v_o;
END $$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- create_payment
--   cash / qris_manual → paid_at = now() (dikonfirmasi kasir)
--   gateway            → pending. gateway_ref = payment_id kita, dibuat SEBELUM memanggil
--                        API Ngonlenin. Alur back-end:
--     1) p := create_payment(order_id, 'gateway')                    -- COMMIT
--     2) panggil API Ngonlenin dengan merchant ref = p.gateway_ref
--     3) attach_gateway_checkout(p.payment_id, txn_id, url, qr, expires_at)
--        (gagal di langkah 2 → apply_payment_event(..., 'failed', source 'system'))
-- Link pending lama otomatis ditutup (expired_at / cancelled_at).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION create_payment(
  p_order_id          uuid,
  p_method            text,
  p_gateway_provider  text DEFAULT 'ngonlenin',
  p_gateway_ref       text DEFAULT NULL,
  p_payment_url       text DEFAULT NULL,
  p_qr_content        text DEFAULT NULL,
  p_expires_at        timestamptz DEFAULT NULL
)
RETURNS payments
LANGUAGE plpgsql AS $$
DECLARE
  v_order    orders;
  v_payment  payments;
  v_id       uuid := uuidv7();
  v_gateway  boolean := p_method = 'gateway';
BEGIN
  SELECT * INTO v_order FROM orders WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_order.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Pesanan sudah dibatalkan' USING ERRCODE = 'check_violation';
  END IF;
  IF has_valid_payment(p_order_id) THEN
    RAISE EXCEPTION 'Pesanan sudah lunas' USING ERRCODE = 'unique_violation';
  END IF;

  UPDATE payments
     SET expired_at   = CASE WHEN expires_at < now() THEN now() END,
         cancelled_at = CASE WHEN expires_at < now() THEN NULL ELSE now() END
   WHERE order_id = p_order_id
     AND paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL;

  INSERT INTO payments (payment_id, order_id, method, amount, gateway_provider, gateway_ref,
                        payment_url, qr_content, expires_at, paid_at)
  VALUES (v_id, p_order_id, p_method, v_order.total_amount,
          CASE WHEN v_gateway THEN coalesce(p_gateway_provider, 'ngonlenin') END,
          CASE WHEN v_gateway THEN coalesce(p_gateway_ref, v_id::text) END,
          p_payment_url, p_qr_content, p_expires_at,
          CASE WHEN v_gateway THEN NULL ELSE now() END)
  RETURNING * INTO v_payment;

  RETURN v_payment;
END $$;
--> statement-breakpoint
-- Simpan info checkout dari gateway. Link hanya diisi selama masih pending; kalau
-- webhook 'paid' sudah lebih dulu masuk, tidak ada tahapan yang tertimpa.
CREATE OR REPLACE FUNCTION attach_gateway_checkout(
  p_payment_id      uuid,
  p_gateway_txn_id  text,
  p_payment_url     text DEFAULT NULL,
  p_qr_content      text DEFAULT NULL,
  p_expires_at      timestamptz DEFAULT NULL
)
RETURNS payments
LANGUAGE sql AS $$
  UPDATE payments p
     SET gateway_txn_id = coalesce(p.gateway_txn_id, p_gateway_txn_id),
         payment_url    = CASE WHEN pending THEN p_payment_url ELSE p.payment_url END,
         qr_content     = CASE WHEN pending THEN p_qr_content  ELSE p.qr_content END,
         expires_at     = CASE WHEN pending THEN p_expires_at  ELSE p.expires_at END
    FROM (SELECT (paid_at IS NULL AND failed_at IS NULL AND expired_at IS NULL AND cancelled_at IS NULL) AS pending
            FROM payments WHERE payment_id = p_payment_id) s
   WHERE p.payment_id = p_payment_id
  RETURNING p.*
$$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- apply_payment_event: SATU-SATUNYA pintu perubahan tahapan pembayaran gateway.
-- Dipanggil oleh: webhook Ngonlenin, polling cek status, job sistem.
--   p_mapped_outcome : hasil mapping status Ngonlenin → 'pending'|'paid'|'failed'|'expired'|'cancelled'
--
-- Masalah nyata yang ditangani:
--   (1) webhook dikirim ulang / polling mengembalikan status sama  → dedupe_key, diproses sekali
--   (2) webhook & polling datang BERSAMAAN                           → lock orders→payments, bergiliran
--   (3) urutan terbalik: 'expired'/'pending' datang SETELAH 'paid'   → paid_at final, tidak tertimpa
--   (4) bayar di detik terakhir: expired dulu lalu paid              → paid_at diisi (expired_at tetap jadi jejak)
--   (5) pesanan sudah batal / sudah lunas lewat link lain lalu paid  → paid_at + refund_required_at
--   (6) nominal dari gateway ≠ tagihan                               → tidak diterapkan (amount_mismatch)
--   (7) signature palsu / ref tidak dikenal                         → dicatat, tidak diterapkan
-- Tidak pernah RAISE untuk kasus di atas → endpoint webhook selalu bisa balas HTTP 200.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION apply_payment_event(
  p_gateway_provider  text,
  p_gateway_ref       text,
  p_mapped_outcome    text,
  p_reported_status   text,
  p_source            text,
  p_signature_valid   boolean,
  p_reported_amount   integer DEFAULT NULL,
  p_event_id          text DEFAULT NULL,       -- id event dari gateway jika ada
  p_paid_at           timestamptz DEFAULT NULL,
  p_gateway_txn_id    text DEFAULT NULL,
  p_payload           jsonb DEFAULT NULL
)
RETURNS TABLE (event_id uuid, payment_id uuid, order_id uuid, result text)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_event_id  uuid;
  v_dedupe    text;
  v_pay       payments;
  v_order     orders;
  v_result    text;
  v_pending   boolean;
  v_now       timestamptz := now();
BEGIN
  v_dedupe := coalesce(p_event_id,
    md5(concat_ws('|', p_gateway_ref, p_reported_status, p_reported_amount, p_paid_at, p_gateway_txn_id)));

  -- (1) Idempotensi. Event kembar yang datang bersamaan menunggu di unique index lalu DO NOTHING.
  INSERT INTO payment_events (gateway_provider, gateway_ref, dedupe_key, source, reported_status,
                              mapped_outcome, reported_amount, signature_valid, payload)
  VALUES (p_gateway_provider, p_gateway_ref, v_dedupe, p_source, p_reported_status,
          p_mapped_outcome, p_reported_amount, p_signature_valid, p_payload)
  ON CONFLICT (gateway_provider, dedupe_key) DO NOTHING
  RETURNING payment_events.event_id INTO v_event_id;

  IF v_event_id IS NULL THEN
    RETURN QUERY
      SELECT NULL::uuid, p.payment_id, p.order_id, 'duplicate_event'::text
      FROM payments p WHERE p.gateway_provider = p_gateway_provider AND p.gateway_ref = p_gateway_ref;
    IF NOT FOUND THEN
      RETURN QUERY SELECT NULL::uuid, NULL::uuid, NULL::uuid, 'duplicate_event'::text;
    END IF;
    RETURN;
  END IF;

  -- (7) signature
  IF NOT p_signature_valid THEN
    UPDATE payment_events SET result = 'invalid_signature' WHERE payment_events.event_id = v_event_id;
    RETURN QUERY SELECT v_event_id, NULL::uuid, NULL::uuid, 'invalid_signature'::text;
    RETURN;
  END IF;

  SELECT * INTO v_pay FROM payments p
  WHERE p.gateway_provider = p_gateway_provider AND p.gateway_ref = p_gateway_ref;
  IF NOT FOUND THEN
    UPDATE payment_events SET result = 'unknown_payment' WHERE payment_events.event_id = v_event_id;
    RETURN QUERY SELECT v_event_id, NULL::uuid, NULL::uuid, 'unknown_payment'::text;
    RETURN;
  END IF;

  -- Kunci ORDERS → PAYMENTS, lalu baca ulang pembayaran setelah lock
  SELECT * INTO v_order FROM orders o WHERE o.order_id = v_pay.order_id FOR UPDATE;
  SELECT * INTO v_pay   FROM payments p WHERE p.payment_id = v_pay.payment_id FOR UPDATE;
  v_pending := v_pay.paid_at IS NULL AND v_pay.failed_at IS NULL
           AND v_pay.expired_at IS NULL AND v_pay.cancelled_at IS NULL;

  IF p_mapped_outcome = 'paid' AND p_reported_amount IS NOT NULL AND p_reported_amount <> v_pay.amount THEN
    v_result := 'amount_mismatch';                                         -- (6)

  ELSIF v_pay.paid_at IS NOT NULL THEN                                     -- (3) uang sudah tercatat = final
    v_result := CASE WHEN p_mapped_outcome = 'paid' THEN 'no_change' ELSE 'ignored_final' END;

  ELSIF p_mapped_outcome = 'pending' THEN
    v_result := CASE WHEN v_pending THEN 'no_change' ELSE 'ignored_stale' END;

  ELSIF p_mapped_outcome IN ('failed', 'expired', 'cancelled') THEN
    IF v_pending THEN
      UPDATE payments p SET
        failed_at    = CASE WHEN p_mapped_outcome = 'failed'    THEN v_now END,
        expired_at   = CASE WHEN p_mapped_outcome = 'expired'   THEN v_now END,
        cancelled_at = CASE WHEN p_mapped_outcome = 'cancelled' THEN v_now END
      WHERE p.payment_id = v_pay.payment_id;
      v_result := 'applied';
    ELSIF (p_mapped_outcome = 'failed'    AND v_pay.failed_at    IS NOT NULL)
       OR (p_mapped_outcome = 'expired'   AND v_pay.expired_at   IS NOT NULL)
       OR (p_mapped_outcome = 'cancelled' AND v_pay.cancelled_at IS NOT NULL) THEN
      v_result := 'no_change';
    ELSE
      v_result := 'ignored_stale';                                          -- tahap akhir pertama yang menang
    END IF;

  ELSIF p_mapped_outcome = 'paid' THEN                                      -- (4)(5) uang masuk
    IF v_order.cancelled_at IS NOT NULL OR has_valid_payment(v_pay.order_id) THEN
      UPDATE payments p
         SET paid_at = coalesce(p_paid_at, v_now), refund_required_at = v_now
       WHERE p.payment_id = v_pay.payment_id;
      v_result := 'refund_required';
    ELSE
      -- link lain yang masih pending tidak boleh ikut dibayar → tutup dulu (masih di bawah lock order)
      UPDATE payments p SET cancelled_at = v_now
       WHERE p.order_id = v_pay.order_id AND p.payment_id <> v_pay.payment_id
         AND p.paid_at IS NULL AND p.failed_at IS NULL AND p.expired_at IS NULL AND p.cancelled_at IS NULL;
      -- trigger t_payments_queue_order: QR yang belum antre → dapat nomor antrean & queued_at
      UPDATE payments p SET paid_at = coalesce(p_paid_at, v_now)
       WHERE p.payment_id = v_pay.payment_id;
      v_result := CASE WHEN v_pending THEN 'applied' ELSE 'applied_late' END;
    END IF;

  ELSE
    v_result := 'ignored_stale';
  END IF;

  IF p_gateway_txn_id IS NOT NULL THEN
    UPDATE payments p SET gateway_txn_id = coalesce(p.gateway_txn_id, p_gateway_txn_id)
     WHERE p.payment_id = v_pay.payment_id;
  END IF;

  UPDATE payment_events e SET result = v_result, payment_id = v_pay.payment_id
   WHERE e.event_id = v_event_id;

  RETURN QUERY SELECT v_event_id, v_pay.payment_id, v_pay.order_id, v_result;
END $$;
--> statement-breakpoint
-- Owner menandai dana refund_required sudah dikembalikan
CREATE OR REPLACE FUNCTION mark_payment_refunded(p_payment_id uuid)
RETURNS payments
LANGUAGE plpgsql AS $$
DECLARE
  v_pay payments;
BEGIN
  UPDATE payments SET refunded_at = now()
   WHERE payment_id = p_payment_id AND refund_required_at IS NOT NULL AND refunded_at IS NULL
  RETURNING * INTO v_pay;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pembayaran tidak perlu / sudah di-refund' USING ERRCODE = 'check_violation';
  END IF;
  RETURN v_pay;
END $$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- get_queue_position: untuk halaman pembeli (link/QR berisi order_id)
-- orders_ahead: pesanan hari yang sama, nomor lebih kecil, belum siap & tidak batal
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_queue_position(p_order_id uuid)
RETURNS TABLE (queue_number integer, orders_ahead integer,
               created_at timestamptz, queued_at timestamptz, processing_at timestamptz,
               ready_at timestamptz, completed_at timestamptz, cancelled_at timestamptz, paid_at timestamptz)
LANGUAGE sql STABLE AS $$
  SELECT o.queue_number,
         CASE WHEN o.queued_at IS NOT NULL AND o.ready_at IS NULL AND o.cancelled_at IS NULL THEN (
           SELECT count(*)::int FROM orders a
           WHERE a.business_date = o.business_date
             AND a.queued_at IS NOT NULL AND a.ready_at IS NULL AND a.cancelled_at IS NULL
             AND a.queue_number < o.queue_number)
         END,
         o.created_at, o.queued_at, o.processing_at, o.ready_at, o.completed_at, o.cancelled_at,
         (SELECT p.paid_at FROM payments p
           WHERE p.order_id = o.order_id AND p.paid_at IS NOT NULL AND p.refund_required_at IS NULL)
  FROM orders o
  WHERE o.order_id = p_order_id
$$;
--> statement-breakpoint
-- ---------------------------------------------------------------------
-- log_wa_message: webhook WhatsApp idempoten (Meta bisa kirim ulang event)
-- Mengembalikan message_id bila baru, NULL bila duplikat (abaikan).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION log_wa_message(
  p_wa_message_id  text,
  p_direction      text,
  p_wa_phone       text,
  p_body           text,
  p_intent         text DEFAULT NULL,
  p_confidence     numeric DEFAULT NULL,
  p_order_id       uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql AS $$
  INSERT INTO wa_messages (wa_message_id, direction, wa_phone, body, intent, intent_confidence, order_id)
  VALUES (p_wa_message_id, p_direction, p_wa_phone, p_body, p_intent, p_confidence, p_order_id)
  ON CONFLICT (wa_message_id) DO NOTHING
  RETURNING message_id
$$;
--> statement-breakpoint
-- =====================================================================
-- Taichan Kating — View & query siap pakai (FS + DS)
-- File : 03_views.sql
-- View hanya membaca. Rekap dihitung dari transaksi, tidak disimpan ulang.
-- View mengembalikan kolom *_at; frontend yang menurunkan status (docs §4).
-- =====================================================================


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
--> statement-breakpoint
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
--> statement-breakpoint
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
--> statement-breakpoint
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
--> statement-breakpoint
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
