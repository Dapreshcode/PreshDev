-- CreateEnum
CREATE TYPE "QuotationItemType" AS ENUM ('BASE', 'FEATURE', 'CUSTOM', 'SERVICE');

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "taxPercentage" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "QuotationItem" ADD COLUMN     "itemType" "QuotationItemType" NOT NULL DEFAULT 'CUSTOM',
ADD COLUMN     "recurringLabel" TEXT,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "QuotationItem_quotationId_idx" ON "QuotationItem"("quotationId");
