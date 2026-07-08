-- Webinar presenter script + slide deck (synced delivery pack)
ALTER TABLE "content_assets" ADD COLUMN IF NOT EXISTS "webinar_delivery_pack" JSONB;
ALTER TABLE "content_versions" ADD COLUMN IF NOT EXISTS "webinar_delivery_pack" JSONB;
