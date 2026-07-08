-- Platform pack scheduler audit fields for scheduled publish cron

ALTER TABLE "platform_packs"
  ADD COLUMN IF NOT EXISTS "scheduler_last_attempt_at" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "scheduler_attempt_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "scheduler_last_error" TEXT;

CREATE INDEX IF NOT EXISTS "platform_packs_schedule_status_publish_status_scheduled_at_idx"
  ON "platform_packs" ("schedule_status", "publish_status", "scheduled_at");
