/*
  Warnings:

  - You are about to drop the `content_asset_versions` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE IF EXISTS "content_asset_versions"
  DROP CONSTRAINT IF EXISTS "content_asset_versions_content_asset_id_fkey";

-- DropIndex
DROP INDEX IF EXISTS "content_assets_work_packet_id_idx";
DROP INDEX IF EXISTS "evidence_packets_topic_id_is_active_idx";

-- AlterTable
ALTER TABLE "calendly_bookings" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "newsletter_subscriptions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "pending_publish_contents" ALTER COLUMN "updated_at" DROP DEFAULT;

-- DropTable
DROP TABLE IF EXISTS "content_asset_versions";
