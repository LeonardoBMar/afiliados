CREATE TYPE "kurotech"."fact_state" AS ENUM('present', 'absent', 'not-applicable', 'unknown');--> statement-breakpoint
CREATE TYPE "kurotech"."inclusion_role" AS ENUM('graphics', 'cooling');--> statement-breakpoint
CREATE TABLE "kurotech"."cpu_specs" (
	"model_id" text NOT NULL,
	"revision" integer NOT NULL,
	"category" "kurotech"."category" GENERATED ALWAYS AS ('cpu'::kurotech.category) STORED NOT NULL,
	"socket" text,
	"socket_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"socket_source_id" text,
	CONSTRAINT "cpu_specs_model_id_revision_pk" PRIMARY KEY("model_id","revision"),
	CONSTRAINT "socket_evidence" CHECK (("kurotech"."cpu_specs"."socket_state" = 'present') = ("kurotech"."cpu_specs"."socket" IS NOT NULL)
 AND ("kurotech"."cpu_specs"."socket_state" = 'unknown' OR "kurotech"."cpu_specs"."socket_source_id" IS NOT NULL)),
	CONSTRAINT "socket_nonempty" CHECK (btrim("kurotech"."cpu_specs"."socket", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '')
);
--> statement-breakpoint
ALTER TABLE "kurotech"."cpu_specs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."memory_specs" (
	"model_id" text NOT NULL,
	"revision" integer NOT NULL,
	"category" "kurotech"."category" GENERATED ALWAYS AS ('memory'::kurotech.category) STORED NOT NULL,
	"generation" text,
	"generation_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"generation_source_id" text,
	"module_capacity_gb" integer,
	"module_capacity_gb_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"module_capacity_gb_source_id" text,
	"transfer_rate_mts" integer,
	"transfer_rate_mts_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"transfer_rate_mts_source_id" text,
	CONSTRAINT "memory_specs_model_id_revision_pk" PRIMARY KEY("model_id","revision"),
	CONSTRAINT "generation_evidence" CHECK (("kurotech"."memory_specs"."generation_state" = 'present') = ("kurotech"."memory_specs"."generation" IS NOT NULL)
 AND ("kurotech"."memory_specs"."generation_state" = 'unknown' OR "kurotech"."memory_specs"."generation_source_id" IS NOT NULL)),
	CONSTRAINT "module_capacity_gb_evidence" CHECK (("kurotech"."memory_specs"."module_capacity_gb_state" = 'present') = ("kurotech"."memory_specs"."module_capacity_gb" IS NOT NULL)
 AND ("kurotech"."memory_specs"."module_capacity_gb_state" = 'unknown' OR "kurotech"."memory_specs"."module_capacity_gb_source_id" IS NOT NULL)),
	CONSTRAINT "transfer_rate_mts_evidence" CHECK (("kurotech"."memory_specs"."transfer_rate_mts_state" = 'present') = ("kurotech"."memory_specs"."transfer_rate_mts" IS NOT NULL)
 AND ("kurotech"."memory_specs"."transfer_rate_mts_state" = 'unknown' OR "kurotech"."memory_specs"."transfer_rate_mts_source_id" IS NOT NULL)),
	CONSTRAINT "memory_values" CHECK (btrim("kurotech"."memory_specs"."generation", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> '' AND "kurotech"."memory_specs"."module_capacity_gb" > 0 AND "kurotech"."memory_specs"."transfer_rate_mts" > 0)
);
--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."model_inclusions" (
	"model_id" text NOT NULL,
	"revision" integer NOT NULL,
	"role" "kurotech"."inclusion_role" NOT NULL,
	"state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"source_id" text,
	CONSTRAINT "model_inclusions_model_id_revision_role_pk" PRIMARY KEY("model_id","revision","role"),
	CONSTRAINT "inclusion_source" CHECK ("kurotech"."model_inclusions"."state" = 'unknown' OR "kurotech"."model_inclusions"."source_id" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "kurotech"."model_inclusions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."model_spec_revisions" (
	"model_id" text NOT NULL,
	"revision" integer NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"withdrawn_at" timestamp with time zone,
	"withdrawn_by" uuid,
	CONSTRAINT "model_spec_revisions_model_id_revision_pk" PRIMARY KEY("model_id","revision"),
	CONSTRAINT "revision_positive" CHECK ("kurotech"."model_spec_revisions"."revision">0),
	CONSTRAINT "revision_dates" CHECK (isfinite("kurotech"."model_spec_revisions"."created_at") AND "kurotech"."model_spec_revisions"."created_at" <= statement_timestamp()
        AND ("kurotech"."model_spec_revisions"."published_at" IS NULL OR "kurotech"."model_spec_revisions"."published_at" BETWEEN "kurotech"."model_spec_revisions"."created_at" AND statement_timestamp())
        AND ("kurotech"."model_spec_revisions"."withdrawn_at" IS NULL OR ("kurotech"."model_spec_revisions"."published_at" IS NOT NULL
          AND "kurotech"."model_spec_revisions"."withdrawn_at" BETWEEN "kurotech"."model_spec_revisions"."published_at" AND statement_timestamp()))),
	CONSTRAINT "revision_authors" CHECK (("kurotech"."model_spec_revisions"."published_at" IS NULL) = ("kurotech"."model_spec_revisions"."published_by" IS NULL)
          AND ("kurotech"."model_spec_revisions"."withdrawn_at" IS NULL) = ("kurotech"."model_spec_revisions"."withdrawn_by" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "kurotech"."model_spec_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kurotech"."motherboard_specs" (
	"model_id" text NOT NULL,
	"revision" integer NOT NULL,
	"category" "kurotech"."category" GENERATED ALWAYS AS ('motherboard'::kurotech.category) STORED NOT NULL,
	"socket" text,
	"socket_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"socket_source_id" text,
	"memory_slots" integer,
	"memory_slots_state" "kurotech"."fact_state" DEFAULT 'unknown' NOT NULL,
	"memory_slots_source_id" text,
	CONSTRAINT "motherboard_specs_model_id_revision_pk" PRIMARY KEY("model_id","revision"),
	CONSTRAINT "socket_evidence" CHECK (("kurotech"."motherboard_specs"."socket_state" = 'present') = ("kurotech"."motherboard_specs"."socket" IS NOT NULL)
 AND ("kurotech"."motherboard_specs"."socket_state" = 'unknown' OR "kurotech"."motherboard_specs"."socket_source_id" IS NOT NULL)),
	CONSTRAINT "socket_nonempty" CHECK (btrim("kurotech"."motherboard_specs"."socket", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') <> ''),
	CONSTRAINT "memory_slots_evidence" CHECK (("kurotech"."motherboard_specs"."memory_slots_state" = 'present') = ("kurotech"."motherboard_specs"."memory_slots" IS NOT NULL)
 AND ("kurotech"."motherboard_specs"."memory_slots_state" = 'unknown' OR "kurotech"."motherboard_specs"."memory_slots_source_id" IS NOT NULL)),
	CONSTRAINT "positive_slots" CHECK ("kurotech"."motherboard_specs"."memory_slots" > 0)
);
--> statement-breakpoint
ALTER TABLE "kurotech"."motherboard_specs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kurotech"."cpu_specs" ADD CONSTRAINT "cpu_specs_socket_source_id_technical_sources_id_fk" FOREIGN KEY ("socket_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."cpu_specs" ADD CONSTRAINT "cpu_specs_model_id_revision_model_spec_revisions_model_id_revision_fk" FOREIGN KEY ("model_id","revision") REFERENCES "kurotech"."model_spec_revisions"("model_id","revision") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."cpu_specs" ADD CONSTRAINT "cpu_specs_model_id_category_models_id_category_fk" FOREIGN KEY ("model_id","category") REFERENCES "kurotech"."models"("id","category") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ADD CONSTRAINT "memory_specs_generation_source_id_technical_sources_id_fk" FOREIGN KEY ("generation_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ADD CONSTRAINT "memory_specs_module_capacity_gb_source_id_technical_sources_id_fk" FOREIGN KEY ("module_capacity_gb_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ADD CONSTRAINT "memory_specs_transfer_rate_mts_source_id_technical_sources_id_fk" FOREIGN KEY ("transfer_rate_mts_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ADD CONSTRAINT "memory_specs_model_id_revision_model_spec_revisions_model_id_revision_fk" FOREIGN KEY ("model_id","revision") REFERENCES "kurotech"."model_spec_revisions"("model_id","revision") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."memory_specs" ADD CONSTRAINT "memory_specs_model_id_category_models_id_category_fk" FOREIGN KEY ("model_id","category") REFERENCES "kurotech"."models"("id","category") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."model_inclusions" ADD CONSTRAINT "model_inclusions_source_id_technical_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."model_inclusions" ADD CONSTRAINT "model_inclusions_model_id_revision_model_spec_revisions_model_id_revision_fk" FOREIGN KEY ("model_id","revision") REFERENCES "kurotech"."model_spec_revisions"("model_id","revision") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."model_spec_revisions" ADD CONSTRAINT "model_spec_revisions_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "kurotech"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."motherboard_specs" ADD CONSTRAINT "motherboard_specs_socket_source_id_technical_sources_id_fk" FOREIGN KEY ("socket_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."motherboard_specs" ADD CONSTRAINT "motherboard_specs_memory_slots_source_id_technical_sources_id_fk" FOREIGN KEY ("memory_slots_source_id") REFERENCES "kurotech"."technical_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."motherboard_specs" ADD CONSTRAINT "motherboard_specs_model_id_revision_model_spec_revisions_model_id_revision_fk" FOREIGN KEY ("model_id","revision") REFERENCES "kurotech"."model_spec_revisions"("model_id","revision") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kurotech"."motherboard_specs" ADD CONSTRAINT "motherboard_specs_model_id_category_models_id_category_fk" FOREIGN KEY ("model_id","category") REFERENCES "kurotech"."models"("id","category") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_current_revision" ON "kurotech"."model_spec_revisions" USING btree ("model_id") WHERE "kurotech"."model_spec_revisions"."published_at" IS NOT NULL AND "kurotech"."model_spec_revisions"."withdrawn_at" IS NULL;