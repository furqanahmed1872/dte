-- AlterTable
ALTER TABLE "content_assets" ADD COLUMN IF NOT EXISTS "block_attributions" JSONB;
