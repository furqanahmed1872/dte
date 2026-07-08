-- Topic intake classification + active evidence packet flag
ALTER TABLE "topics" ADD COLUMN IF NOT EXISTS "topic_categories" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "topics" ADD COLUMN IF NOT EXISTS "intake_classification_status" TEXT;
ALTER TABLE "topics" ADD COLUMN IF NOT EXISTS "classification_reason" TEXT;
ALTER TABLE "topics" ADD COLUMN IF NOT EXISTS "category_confidence" DECIMAL(4,3);

ALTER TABLE "evidence_packets" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "evidence_packets_topic_id_is_active_idx"
  ON "evidence_packets"("topic_id", "is_active");
