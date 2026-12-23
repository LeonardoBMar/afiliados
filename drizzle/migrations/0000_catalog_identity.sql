CREATE SCHEMA "kurotech";
--> statement-breakpoint
CREATE TYPE "kurotech"."category" AS ENUM('cpu', 'motherboard', 'memory', 'storage', 'powerSupply', 'case', 'graphics', 'cooling', 'mouse', 'keyboard', 'monitor', 'headset', 'mousepad', 'suporte', 'computador');--> statement-breakpoint
CREATE TYPE "kurotech"."identifier_kind" AS ENUM('mpn', 'gtin');--> statement-breakpoint
CREATE TYPE "kurotech"."source_kind" AS ENUM('manufacturer', 'manual');--> statement-breakpoint
CREATE TYPE "kurotech"."model_status" AS ENUM('draft', 'in-review', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "kurotech"."subcategory" AS ENUM('ssd', 'hdd', 'air-cooler', 'liquid-cooler', 'fan');--> statement-breakpoint
CREATE TABLE "kurotech"."model_identifiers" (
	"model_id" text NOT NULL,
	"kind" "kurotech"."identifier_kind" NOT NULL,
	"value" text NOT NULL,
	"normalized" text GENERATED ALWAYS AS (upper(btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))) STORED NOT NULL,
	CONSTRAINT "model_identifiers_model_id_kind_normalized_pk" PRIMARY KEY("model_id","kind","normalized"),
	CONSTRAINT "identifier_nonempty" CHECK ("kurotech"."model_identifiers"."normalized" <> '')
);
--> statement-breakpoint
ALTER TABLE "kurotech"."model_identifiers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."models" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"category" "kurotech"."category" NOT NULL,
	"subcategory" "kurotech"."subcategory",
	"title" text NOT NULL,
	"hardware_revision" text,
	"color" text,
	"status" "kurotech"."model_status" DEFAULT 'draft' NOT NULL,
	"identity_locked" boolean DEFAULT false NOT NULL,
	"lock_version" integer DEFAULT 1 NOT NULL,
	"units_per_kit" integer,
	"kit_source_id" text,
	CONSTRAINT "model_identity_category" UNIQUE("id","category"),
	CONSTRAINT "model_text" CHECK (btrim("kurotech"."models"."id", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."models"."title", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."models"."hardware_revision", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."models"."color", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> ''),
	CONSTRAINT "model_version" CHECK ("kurotech"."models"."lock_version" > 0),
	CONSTRAINT "model_kit" CHECK (("kurotech"."models"."units_per_kit" IS NULL) = ("kurotech"."models"."kit_source_id" IS NULL) AND "kurotech"."models"."units_per_kit" >= 2),
	CONSTRAINT "model_subcategory" CHECK (CASE "kurotech"."models"."category"
 WHEN 'storage' THEN "kurotech"."models"."subcategory" IS NOT NULL AND "kurotech"."models"."subcategory" IN ('ssd','hdd')
 WHEN 'cooling' THEN "kurotech"."models"."subcategory" IS NOT NULL AND "kurotech"."models"."subcategory" IN ('air-cooler','liquid-cooler','fan')
 ELSE "kurotech"."models"."subcategory" IS NULL END)
);
--> statement-breakpoint
ALTER TABLE "kurotech"."models" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."product_families" (
	"id" text PRIMARY KEY NOT NULL,
	"brand" text,
	"name" text NOT NULL,
	CONSTRAINT "family_text" CHECK (btrim("kurotech"."product_families"."id", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."product_families"."name", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."product_families"."brand", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '')
);
--> statement-breakpoint
ALTER TABLE "kurotech"."product_families" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."technical_sources" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "kurotech"."source_kind" NOT NULL,
	"reference" text NOT NULL,
	"locator" text NOT NULL,
	"version" text,
	"retrieved_at" timestamp with time zone,
	CONSTRAINT "source_required_text" CHECK (btrim("kurotech"."technical_sources"."id", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."technical_sources"."reference", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND btrim("kurotech"."technical_sources"."locator", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> ''),
	CONSTRAINT "source_traceability" CHECK (btrim("kurotech"."technical_sources"."version", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND ("kurotech"."technical_sources"."version" IS NOT NULL OR "kurotech"."technical_sources"."retrieved_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "kurotech"."technical_sources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kurotech"."model_identifiers" ADD CONSTRAINT "model_identifiers_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "kurotech"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."models" ADD CONSTRAINT "models_family_id_product_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "kurotech"."product_families"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."models" ADD CONSTRAINT "models_kit_source_id_technical_sources_id_fk" FOREIGN KEY ("kit_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "identifier_lookup" ON "kurotech"."model_identifiers" USING btree ("kind","normalized");--> statement-breakpoint
CREATE INDEX "models_family_status" ON "kurotech"."models" USING btree ("family_id","status");