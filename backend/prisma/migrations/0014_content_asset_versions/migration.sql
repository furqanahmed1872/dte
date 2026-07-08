-- CreateTable
CREATE TABLE "content_asset_versions" (
    "id" UUID NOT NULL,
    "content_asset_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "content_title" TEXT NOT NULL,
    "content_summary" TEXT,
    "content_body" TEXT,
    "block_attributions" JSONB,
    "evidence_packet_id" UUID,
    "risk_level" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_asset_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "content_asset_versions_content_asset_id_idx" ON "content_asset_versions"("content_asset_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_asset_versions_content_asset_id_version_number_key" ON "content_asset_versions"("content_asset_id", "version_number");

-- AddForeignKey
ALTER TABLE "content_asset_versions" ADD CONSTRAINT "content_asset_versions_content_asset_id_fkey" FOREIGN KEY ("content_asset_id") REFERENCES "content_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
