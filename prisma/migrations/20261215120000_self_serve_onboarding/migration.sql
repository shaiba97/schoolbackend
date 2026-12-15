-- CreateEnum
CREATE TYPE "school_type" AS ENUM ('PUBLIC', 'PRIVATE', 'INTERNATIONAL');

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "address_line" VARCHAR(200),
ADD COLUMN     "city" VARCHAR(100),
ADD COLUMN     "registration_no" VARCHAR(60),
ADD COLUMN     "school_type" "school_type";

-- CreateTable
CREATE TABLE "tenant_academic_profiles" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "secondary_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "grade_counts" JSONB NOT NULL DEFAULT '{}',
    "track_start_grade" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenant_academic_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_grades" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "level" VARCHAR(30) NOT NULL,
    "grade_number" INTEGER NOT NULL,
    "name_en" VARCHAR(80) NOT NULL,
    "name_ar" VARCHAR(80) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_tracks" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name_en" VARCHAR(80) NOT NULL,
    "name_ar" VARCHAR(80) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_requests" (
    "id" UUID NOT NULL,
    "idempotency_key" VARCHAR(120) NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "tenant_id" UUID,
    "response_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "onboarding_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_academic_profiles_tenant_id_key" ON "tenant_academic_profiles"("tenant_id");

-- CreateIndex
CREATE INDEX "tenant_grades_tenant_id_sort_order_idx" ON "tenant_grades"("tenant_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_grades_tenant_id_level_grade_number_key" ON "tenant_grades"("tenant_id", "level", "grade_number");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_tracks_tenant_id_name_ar_key" ON "tenant_tracks"("tenant_id", "name_ar");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_requests_idempotency_key_key" ON "onboarding_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "onboarding_requests_tenant_id_idx" ON "onboarding_requests"("tenant_id");

-- AddForeignKey
ALTER TABLE "tenant_academic_profiles" ADD CONSTRAINT "tenant_academic_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_grades" ADD CONSTRAINT "tenant_grades_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_tracks" ADD CONSTRAINT "tenant_tracks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_requests" ADD CONSTRAINT "onboarding_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
