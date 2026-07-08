-- AlterTable
ALTER TABLE "inbound_leads" ADD COLUMN "email_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "sms_consent" BOOLEAN NOT NULL DEFAULT false;
