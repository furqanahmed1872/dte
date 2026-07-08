-- AlterTable
ALTER TABLE "inbound_leads" DROP COLUMN "first_name",
DROP COLUMN "last_name",
DROP COLUMN "title",
ADD COLUMN "full_name" TEXT NOT NULL,
ADD COLUMN "service_interest" TEXT,
ALTER COLUMN "company_name" DROP NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;
