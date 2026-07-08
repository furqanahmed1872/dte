-- AlterTable
ALTER TABLE "calendly_bookings" ADD COLUMN "meeting_url" TEXT,
ADD COLUMN "recall_bot_id" TEXT,
ADD COLUMN "recall_recording_id" TEXT,
ADD COLUMN "recording_status" TEXT NOT NULL DEFAULT 'pending';

-- CreateTable
CREATE TABLE "calendly_booking_transcripts" (
    "id" UUID NOT NULL,
    "calendly_booking_id" UUID NOT NULL,
    "recall_recording_id" TEXT NOT NULL,
    "sentences" JSONB,
    "summary" TEXT,
    "fetched_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "calendly_booking_transcripts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "calendly_booking_transcripts_calendly_booking_id_key" ON "calendly_booking_transcripts"("calendly_booking_id");

-- CreateIndex
CREATE INDEX "calendly_bookings_recall_bot_id_idx" ON "calendly_bookings"("recall_bot_id");

-- CreateIndex
CREATE INDEX "calendly_bookings_recording_status_idx" ON "calendly_bookings"("recording_status");

-- AddForeignKey
ALTER TABLE "calendly_booking_transcripts" ADD CONSTRAINT "calendly_booking_transcripts_calendly_booking_id_fkey" FOREIGN KEY ("calendly_booking_id") REFERENCES "calendly_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
