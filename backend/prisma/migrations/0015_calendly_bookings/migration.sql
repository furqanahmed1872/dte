-- CreateTable
CREATE TABLE "calendly_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "calendly_invitee_uri" TEXT NOT NULL,
    "calendly_event_uri" TEXT,
    "webhook_event" TEXT NOT NULL,
    "invitee_name" TEXT NOT NULL,
    "invitee_email" TEXT NOT NULL,
    "invitee_timezone" TEXT,
    "event_name" TEXT,
    "start_time" TIMESTAMPTZ,
    "end_time" TIMESTAMPTZ,
    "invitee_status" TEXT NOT NULL DEFAULT 'active',
    "cancel_url" TEXT,
    "reschedule_url" TEXT,
    "rescheduled" BOOLEAN NOT NULL DEFAULT false,
    "questions_and_answers" JSONB,
    "raw_payload" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "calendly_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "calendly_bookings_calendly_invitee_uri_key" ON "calendly_bookings"("calendly_invitee_uri");

-- CreateIndex
CREATE INDEX "calendly_bookings_invitee_email_idx" ON "calendly_bookings"("invitee_email");

-- CreateIndex
CREATE INDEX "calendly_bookings_start_time_idx" ON "calendly_bookings"("start_time");

-- CreateIndex
CREATE INDEX "calendly_bookings_invitee_status_idx" ON "calendly_bookings"("invitee_status");
