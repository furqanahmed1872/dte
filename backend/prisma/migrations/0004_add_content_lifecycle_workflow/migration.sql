-- Content Lifecycle / Workflow State Machine — Transition Control Standard

-- AlterTable: control-state overlay (Blocked/Escalated/Hold) on topics
ALTER TABLE "topics" ADD COLUMN "control_state" TEXT;
ALTER TABLE "topics" ADD COLUMN "control_state_reason" TEXT;
ALTER TABLE "topics" ADD COLUMN "prior_state" TEXT;

-- CreateIndex
CREATE INDEX "topics_control_state_idx" ON "topics"("control_state");

-- CreateTable: immutable audit trail of every lifecycle transition
CREATE TABLE "content_lifecycle_events" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "from_state" TEXT NOT NULL,
    "to_state" TEXT NOT NULL,
    "triggered_by_type" TEXT NOT NULL,
    "triggered_by_user_id" UUID,
    "triggered_by_agent" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_lifecycle_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "content_lifecycle_events_topic_id_idx" ON "content_lifecycle_events"("topic_id");

-- CreateIndex
CREATE INDEX "content_lifecycle_events_to_state_idx" ON "content_lifecycle_events"("to_state");

-- CreateIndex
CREATE INDEX "content_lifecycle_events_created_at_idx" ON "content_lifecycle_events"("created_at");

-- AddForeignKey
ALTER TABLE "content_lifecycle_events" ADD CONSTRAINT "content_lifecycle_events_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_lifecycle_events" ADD CONSTRAINT "content_lifecycle_events_triggered_by_user_id_fkey" FOREIGN KEY ("triggered_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
