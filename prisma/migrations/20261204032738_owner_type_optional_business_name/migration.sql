-- CreateEnum
CREATE TYPE "ProjectOwnerType" AS ENUM ('INDIVIDUAL', 'BUSINESS', 'ORGANIZATION');

-- AlterTable
ALTER TABLE "ProjectRequest" ADD COLUMN     "budget" DECIMAL(12,2),
ADD COLUMN     "budgetCurrency" "Currency",
ADD COLUMN     "projectOwnerType" "ProjectOwnerType" NOT NULL DEFAULT 'BUSINESS',
ALTER COLUMN "businessName" DROP NOT NULL;
