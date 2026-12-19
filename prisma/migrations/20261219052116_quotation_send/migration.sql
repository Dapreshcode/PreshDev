-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "acceptedName" TEXT,
ADD COLUMN     "declineReason" TEXT,
ADD COLUMN     "declinedAt" TIMESTAMP(3),
ADD COLUMN     "termsVersion" TEXT;
