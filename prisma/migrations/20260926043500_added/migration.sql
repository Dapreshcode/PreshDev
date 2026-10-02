-- CreateEnum
CREATE TYPE "PreferredContactMethod" AS ENUM ('EMAIL', 'PHONE', 'WHATSAPP', 'FACEBOOK_MESSENGER', 'TELEGRAM');

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "preferredContactMethod" "PreferredContactMethod";

-- AlterTable
ALTER TABLE "ProjectRequest" ADD COLUMN     "preferredContactMethod" "PreferredContactMethod";
