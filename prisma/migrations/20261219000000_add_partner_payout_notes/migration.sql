-- Add payout/reference and notes fields to platform partners.
ALTER TABLE "platform_partners"
  ADD COLUMN IF NOT EXISTS "payout_reference" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "notes" TEXT;