-- Align schedule_status for packs already published (early publish left SCHEDULED in place)

UPDATE "platform_packs"
SET "schedule_status" = 'UNSCHEDULED'
WHERE "publish_status" = 'PUBLISHED'
  AND "schedule_status" IN ('SCHEDULED', 'RESCHEDULED');
