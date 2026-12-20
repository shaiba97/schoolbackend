-- Document templates, bonafide purposes, and exam-room columns on halls.

CREATE TYPE "document_template_type" AS ENUM ('ADMISSION', 'ID_CARD', 'BONAFIDE', 'TRANSFER', 'FIRE_NOTICE');
CREATE TYPE "document_audience" AS ENUM ('STUDENT', 'TEACHER');

CREATE TABLE "bonafide_purposes" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "name_ar" VARCHAR(120) NOT NULL,
    "audience" "document_audience" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bonafide_purposes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document_templates" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "type" "document_template_type" NOT NULL,
    "audience" "document_audience" NOT NULL,
    "level_id" VARCHAR(40),
    "purpose_id" UUID,
    "text_color" VARCHAR(9) NOT NULL DEFAULT '#1A1C1C',
    "background_color" VARCHAR(9) NOT NULL DEFAULT '#FFFFFF',
    "body_en" TEXT NOT NULL DEFAULT '',
    "body_ar" TEXT NOT NULL DEFAULT '',
    "reserve_photo" BOOLEAN NOT NULL DEFAULT false,
    "width_mm" DECIMAL(6,2),
    "height_mm" DECIMAL(6,2),
    "use_default_size" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "document_templates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "bonafide_purposes_id_tenant_id_key" ON "bonafide_purposes"("id", "tenant_id");
CREATE INDEX "bonafide_purposes_tenant_id_audience_active_idx" ON "bonafide_purposes"("tenant_id", "audience", "active");

CREATE UNIQUE INDEX "document_templates_tenant_id_type_audience_level_id_purpose_id_key" ON "document_templates"("tenant_id", "type", "audience", "level_id", "purpose_id");
CREATE INDEX "document_templates_tenant_id_type_audience_idx" ON "document_templates"("tenant_id", "type", "audience");
CREATE INDEX "document_templates_tenant_id_purpose_id_idx" ON "document_templates"("tenant_id", "purpose_id");

ALTER TABLE "bonafide_purposes" ADD CONSTRAINT "bonafide_purposes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_purpose_id_tenant_id_fkey" FOREIGN KEY ("purpose_id", "tenant_id") REFERENCES "bonafide_purposes"("id", "tenant_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "halls"
    ADD COLUMN IF NOT EXISTS "classroom_id" UUID,
    ADD COLUMN IF NOT EXISTS "seats_per_exam" INTEGER,
    ADD COLUMN IF NOT EXISTS "rows" INTEGER,
    ADD COLUMN IF NOT EXISTS "columns" INTEGER;
