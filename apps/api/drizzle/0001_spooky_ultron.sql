CREATE TYPE "public"."chat_intent" AS ENUM('pesan', 'tanya_menu', 'tanya_harga', 'tanya_jam_buka', 'cek_antrean', 'sapaan', 'di_luar_konteks');--> statement-breakpoint
CREATE TYPE "public"."checkout_status" AS ENUM('menunggu_bayar', 'lunas', 'kedaluwarsa', 'dibatalkan');--> statement-breakpoint
CREATE TYPE "public"."gateway_payment_status" AS ENUM('pending', 'paid', 'failed', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_event_result" AS ENUM('applied', 'applied_late', 'refund_required', 'no_change', 'ignored_stale', 'ignored_final', 'amount_mismatch', 'invalid_signature', 'unknown_payment');--> statement-breakpoint
CREATE TYPE "public"."payment_event_source" AS ENUM('webhook', 'status_check', 'system', 'manual');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('owner', 'kasir');--> statement-breakpoint
CREATE TYPE "public"."wa_direction" AS ENUM('inbound', 'outbound');--> statement-breakpoint
ALTER TYPE "public"."order_source" ADD VALUE 'qr_meja';--> statement-breakpoint
CREATE TABLE "checkouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"table_id" uuid NOT NULL,
	"business_date" date NOT NULL,
	"guest_token" uuid NOT NULL,
	"client_request_id" uuid NOT NULL,
	"customer_name" text NOT NULL,
	"note" text,
	"items" jsonb NOT NULL,
	"total_price" integer NOT NULL,
	"status" "checkout_status" DEFAULT 'menunggu_bayar' NOT NULL,
	"order_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "checkouts_client_request_id_unique" UNIQUE("client_request_id"),
	CONSTRAINT "checkouts_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE TABLE "daily_stocks" (
	"id" serial PRIMARY KEY NOT NULL,
	"menu_id" text NOT NULL,
	"business_date" date NOT NULL,
	"initial_stock" integer NOT NULL,
	"remaining_stock" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_stocks_range" CHECK ("daily_stocks"."initial_stock" >= 0 AND "daily_stocks"."remaining_stock" BETWEEN 0 AND "daily_stocks"."initial_stock")
);
--> statement-breakpoint
CREATE TABLE "dining_tables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"qr_token" text NOT NULL,
	"seats" integer DEFAULT 4 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dining_tables_code_unique" UNIQUE("code"),
	CONSTRAINT "dining_tables_qr_token_unique" UNIQUE("qr_token")
);
--> statement-breakpoint
CREATE TABLE "gateway_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"checkout_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"ref" text NOT NULL,
	"txn_id" text,
	"amount" integer NOT NULL,
	"payment_url" text,
	"qr_content" text,
	"expires_at" timestamp with time zone,
	"status" "gateway_payment_status" DEFAULT 'pending' NOT NULL,
	"paid_at" timestamp with time zone,
	"refund_required_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gateway_payment_id" uuid,
	"provider" text NOT NULL,
	"ref" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"source" "payment_event_source" NOT NULL,
	"reported_status" text NOT NULL,
	"mapped_outcome" text NOT NULL,
	"reported_amount" integer,
	"signature_valid" boolean NOT NULL,
	"payload" jsonb,
	"result" "payment_event_result",
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"full_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'kasir' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_username_format" CHECK ("users"."username" ~ '^[a-z0-9_.]{3,30}$')
);
--> statement-breakpoint
CREATE TABLE "wa_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wa_message_id" text NOT NULL,
	"direction" "wa_direction" NOT NULL,
	"phone" text NOT NULL,
	"body" text NOT NULL,
	"intent" "chat_intent",
	"intent_confidence" double precision,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wa_messages_wa_message_id_unique" UNIQUE("wa_message_id"),
	CONSTRAINT "wa_messages_phone_format" CHECK ("wa_messages"."phone" ~ '^62[0-9]{8,13}$')
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "stock_reserved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "checkouts" ADD CONSTRAINT "checkouts_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkouts" ADD CONSTRAINT "checkouts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stocks" ADD CONSTRAINT "daily_stocks_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_checkout_id_checkouts_id_fk" FOREIGN KEY ("checkout_id") REFERENCES "public"."checkouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_gateway_payment_id_gateway_payments_id_fk" FOREIGN KEY ("gateway_payment_id") REFERENCES "public"."gateway_payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_messages" ADD CONSTRAINT "wa_messages_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checkouts_table_status_idx" ON "checkouts" USING btree ("table_id","status");--> statement-breakpoint
CREATE INDEX "checkouts_guest_date_idx" ON "checkouts" USING btree ("guest_token","business_date");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_stocks_menu_date_uq" ON "daily_stocks" USING btree ("menu_id","business_date");--> statement-breakpoint
CREATE UNIQUE INDEX "gateway_payments_provider_ref_uq" ON "gateway_payments" USING btree ("provider","ref");--> statement-breakpoint
CREATE UNIQUE INDEX "gateway_payments_one_pending_uq" ON "gateway_payments" USING btree ("checkout_id") WHERE "gateway_payments"."status" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "payment_events_provider_dedupe_uq" ON "payment_events" USING btree ("provider","dedupe_key");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "wa_messages_phone_created_idx" ON "wa_messages" USING btree ("phone","created_at");