-- Add guests column to store Calendly invitee guests (additional attendees)
ALTER TABLE "calendly_bookings" ADD COLUMN "guests" JSONB;
