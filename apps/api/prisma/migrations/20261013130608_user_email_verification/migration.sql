-- AlterTable
ALTER TABLE "users" ADD COLUMN     "code_expires_at" TIMESTAMP(3),
ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verification_code" TEXT;
