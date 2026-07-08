-- Durable content generation jobs (RabbitMQ + checkpoint resume)

CREATE TABLE "content_generation_jobs" (
    "id" UUID NOT NULL,
    "job_type" TEXT NOT NULL,
    "topic_id" UUID NOT NULL,
    "content_asset_id" UUID,
    "requested_by_id" UUID,
    "status" TEXT NOT NULL,
    "current_step" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "evidence_packet_id" UUID,
    "work_packet_id" TEXT,
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "error_message" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "last_heartbeat_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ,
    "finished_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "content_generation_jobs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "content_generation_jobs_topic_id_status_idx" ON "content_generation_jobs"("topic_id", "status");
CREATE INDEX "content_generation_jobs_job_type_status_idx" ON "content_generation_jobs"("job_type", "status");
CREATE INDEX "content_generation_jobs_status_last_heartbeat_at_idx" ON "content_generation_jobs"("status", "last_heartbeat_at");
CREATE INDEX "content_generation_jobs_created_at_idx" ON "content_generation_jobs"("created_at" DESC);

ALTER TABLE "content_generation_jobs" ADD CONSTRAINT "content_generation_jobs_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "content_generation_jobs" ADD CONSTRAINT "content_generation_jobs_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
