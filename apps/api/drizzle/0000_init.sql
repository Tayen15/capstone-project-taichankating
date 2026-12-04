CREATE TYPE "public"."menu_category" AS ENUM('sate', 'minuman', 'pelengkap', 'add_on');--> statement-breakpoint
CREATE TYPE "public"."order_source" AS ENUM('kasir', 'whatsapp', 'telegram');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('antre', 'diproses', 'siap', 'selesai', 'dibatalkan');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('makan_di_tempat', 'bungkus', 'pickup_gojek');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('tunai', 'qris');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('belum_bayar', 'lunas');--> statement-breakpoint
CREATE TYPE "public"."spice_level" AS ENUM('tidak_pedas', 'sedang', 'pedas', 'extra_pedas');--> statement-breakpoint
CREATE TABLE "menus" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" "menu_category" NOT NULL,
	"price" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "menus_price_non_negative" CHECK ("menus"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" uuid NOT NULL,
	"menu_id" text NOT NULL,
	"menu_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"price" integer NOT NULL,
	"subtotal" integer NOT NULL,
	"spice_level" "spice_level",
	"sambal_dipisah" boolean DEFAULT false NOT NULL,
	"note" text,
	CONSTRAINT "order_items_quantity_positive" CHECK ("order_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"business_date" date NOT NULL,
	"queue_number" integer NOT NULL,
	"customer_name" text,
	"order_source" "order_source" DEFAULT 'kasir' NOT NULL,
	"order_type" "order_type" NOT NULL,
	"status" "order_status" DEFAULT 'antre' NOT NULL,
	"payment_status" "payment_status" DEFAULT 'belum_bayar' NOT NULL,
	"total_price" integer NOT NULL,
	"note" text,
	"takeaway_checklist" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_code_unique" UNIQUE("code"),
	CONSTRAINT "orders_total_non_negative" CHECK ("orders"."total_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"method" "payment_method" NOT NULL,
	"amount" integer NOT NULL,
	"reference" text,
	"paid_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_menu_id_idx" ON "order_items" USING btree ("menu_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_business_date_queue_number_uq" ON "orders" USING btree ("business_date","queue_number");--> statement-breakpoint
CREATE INDEX "orders_business_date_status_idx" ON "orders" USING btree ("business_date","status");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_order_id_uq" ON "payments" USING btree ("order_id");