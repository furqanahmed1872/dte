-- Topic discovery jobs run before a topic exists (nullable topic_id)

ALTER TABLE "content_generation_jobs" ALTER COLUMN "topic_id" DROP NOT NULL;

ALTER TABLE "content_generation_jobs" DROP CONSTRAINT IF EXISTS "content_generation_jobs_topic_id_fkey";

ALTER TABLE "content_generation_jobs"
  ADD CONSTRAINT "content_generation_jobs_topic_id_fkey"
  FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
