-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "paymentAccountId" TEXT;

-- AlterTable
ALTER TABLE "PaymentAccount" ADD COLUMN     "countries" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "extraDetails" TEXT,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Payment_paymentAccountId_idx" ON "Payment"("paymentAccountId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_paymentAccountId_fkey" FOREIGN KEY ("paymentAccountId") REFERENCES "PaymentAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
