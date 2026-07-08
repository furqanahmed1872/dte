-- Content version history for rollback and audit (BAE Content Queue)

CREATE TABLE "content_versions" (
    "id" UUID NOT NULL,
    "content_asset_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "content_title" TEXT NOT NULL,
    "content_summary" TEXT,
    "content_body" TEXT NOT NULL,
    "block_attributions" JSONB,
    "work_packet_data" JSONB,
    "change_type" TEXT NOT NULL,
    "change_note" TEXT,
    "source_version_number" INTEGER,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_versions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "content_versions_content_asset_id_version_number_key"
    ON "content_versions"("content_asset_id", "version_number");

CREATE INDEX "content_versions_content_asset_id_idx"
    ON "content_versions"("content_asset_id");

ALTER TABLE "content_versions"
    ADD CONSTRAINT "content_versions_content_asset_id_fkey"
    FOREIGN KEY ("content_asset_id") REFERENCES "content_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "content_versions"
    ADD CONSTRAINT "content_versions_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
