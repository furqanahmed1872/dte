-- Work packet fields for BAE Approval Center (Agent 9.1 stack)
ALTER TABLE "content_assets" ADD COLUMN IF NOT EXISTS "work_packet_id" TEXT;
ALTER TABLE "content_assets" ADD COLUMN IF NOT EXISTS "work_packet_data" JSONB;

CREATE INDEX IF NOT EXISTS "content_assets_work_packet_id_idx" ON "content_assets"("work_packet_id");
