-- CreateEnum
CREATE TYPE "coupon_kind" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "coupon_status" AS ENUM ('ACTIVE', 'PAUSED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "partner_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "rollout_status" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED');

-- CreateTable
CREATE TABLE "platform_coupons" (
    "id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "kind" "coupon_kind" NOT NULL DEFAULT 'PERCENT',
    "value" DECIMAL(12,2) NOT NULL,
    "scope" VARCHAR(20) NOT NULL,
    "scope_label" VARCHAR(120),
    "plan_id" UUID,
    "region" VARCHAR(40),
    "status" "coupon_status" NOT NULL DEFAULT 'ACTIVE',
    "redemptions" INTEGER NOT NULL DEFAULT 0,
    "max_redemptions" INTEGER,
    "expires_at" TIMESTAMPTZ(6),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_coupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_partners" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "region" VARCHAR(40),
    "contact_email" VARCHAR(200),
    "contact_phone" VARCHAR(40),
    "status" "partner_status" NOT NULL DEFAULT 'ACTIVE',
    "schools_count" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_rollouts" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "status" "rollout_status" NOT NULL DEFAULT 'PLANNED',
    "target_audience" VARCHAR(20) NOT NULL DEFAULT 'all',
    "region" VARCHAR(40),
    "plan_id" UUID,
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_rollouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_coupons_code_key" ON "platform_coupons"("code");

-- CreateIndex
CREATE INDEX "platform_coupons_status_idx" ON "platform_coupons"("status");

-- CreateIndex
CREATE INDEX "platform_partners_status_idx" ON "platform_partners"("status");

-- CreateIndex
CREATE INDEX "platform_rollouts_status_idx" ON "platform_rollouts"("status");

-- AddForeignKey
ALTER TABLE "platform_coupons" ADD CONSTRAINT "platform_coupons_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "platform_admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_coupons" ADD CONSTRAINT "platform_coupons_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "platform_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_partners" ADD CONSTRAINT "platform_partners_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "platform_admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_rollouts" ADD CONSTRAINT "platform_rollouts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "platform_admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_rollouts" ADD CONSTRAINT "platform_rollouts_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "platform_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;
