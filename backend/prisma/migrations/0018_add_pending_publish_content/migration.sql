-- Add PAP ingest handoff for platform packs (feat-BaePublishPipeline)

ALTER TABLE "platform_packs" ADD COLUMN IF NOT EXISTS "pap_ingest_id" UUID;

CREATE INDEX IF NOT EXISTS "platform_packs_pap_ingest_id_idx" ON "platform_packs"("pap_ingest_id");

CREATE TABLE IF NOT EXISTS "pending_publish_contents" (
    "id" UUID NOT NULL,
    "platform_pack_id" UUID NOT NULL,
    "content_asset_id" UUID NOT NULL,
    "platform_name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "cta_text" TEXT NOT NULL,
    "destination_url" TEXT NOT NULL,
    "tracking_code" TEXT,
    "approval_id" UUID,
    "evidence_packet_id" UUID,
    "ingest_status" TEXT NOT NULL DEFAULT 'PENDING',
    "ingested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pending_publish_contents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pending_publish_contents_platform_pack_id_key"
  ON "pending_publish_contents"("platform_pack_id");

CREATE INDEX IF NOT EXISTS "pending_publish_contents_ingest_status_idx"
  ON "pending_publish_contents"("ingest_status");

CREATE INDEX IF NOT EXISTS "pending_publish_contents_content_asset_id_idx"
  ON "pending_publish_contents"("content_asset_id");
