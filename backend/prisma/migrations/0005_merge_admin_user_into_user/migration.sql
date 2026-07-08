-- Merge AdminUser into User: the auth-identity table (admin_users) and the BAE
-- domain-actor table (users) had no enforced link, which is what caused
-- "No active BAE user profile is associated with this account" for valid logins.
-- Collapsing them into one table removes that gap.

-- Stale tokens reference admin_users rows that won't exist in users after the
-- drop below; clear them rather than leave dangling FK values.
DELETE FROM "admin_password_reset_tokens";

-- DropForeignKey
ALTER TABLE "admin_password_reset_tokens" DROP CONSTRAINT "admin_password_reset_tokens_user_id_fkey";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "password" TEXT;

-- DropTable
DROP TABLE "admin_users";

-- AddForeignKey
ALTER TABLE "admin_password_reset_tokens" ADD CONSTRAINT "admin_password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
