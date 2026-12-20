/*
  Warnings:

  - A unique constraint covering the columns `[accessToken]` on the table `Quotation` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "accessToken" TEXT,
ADD COLUMN     "sentAt" TIMESTAMP(3),
ADD COLUMN     "source" "QuotationSource" NOT NULL DEFAULT 'CUSTOM',
ADD COLUMN     "viewedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_accessToken_key" ON "Quotation"("accessToken");
