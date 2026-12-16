-- Add partner attribution to platform coupons.
ALTER TABLE "platform_coupons"
  ADD COLUMN IF NOT EXISTS "partner_id" UUID,
  ADD COLUMN IF NOT EXISTS "partner_commission_percent" NUMERIC(5, 2);

ALTER TABLE "platform_coupons"
  ADD CONSTRAINT "platform_coupons_partner_id_fkey"
  FOREIGN KEY ("partner_id") REFERENCES "platform_partners"("id")
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "platform_coupons_partner_id_idx"
  ON "platform_coupons" ("partner_id");
