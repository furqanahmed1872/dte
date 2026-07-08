-- Create table for draft image metadata (multi-image support per content version)
CREATE TABLE "public"."content_asset_image_meta" (
  "id" UUID NOT NULL,
  "content_asset_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "placement_key" TEXT,
  "section_heading" TEXT,
  "image_url" TEXT NOT NULL,
  "alt_text" TEXT NOT NULL,
  "description" TEXT,
  "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "content_asset_image_meta_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "content_asset_image_meta_content_asset_id_version_number_idx"
ON "public"."content_asset_image_meta"("content_asset_id", "version_number");

CREATE INDEX "content_asset_image_meta_content_asset_id_version_number_sort_order_idx"
ON "public"."content_asset_image_meta"("content_asset_id", "version_number", "sort_order");

ALTER TABLE "public"."content_asset_image_meta"
ADD CONSTRAINT "content_asset_image_meta_content_asset_id_fkey"
FOREIGN KEY ("content_asset_id")
REFERENCES "public"."content_assets"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
