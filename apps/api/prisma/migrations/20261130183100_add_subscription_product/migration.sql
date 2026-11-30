-- Subscriptions are sold by period and never enter stock.
-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY', 'YEARLY');

-- AlterEnum
ALTER TYPE "ProductType" ADD VALUE 'SUBSCRIPTION';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "billingInterval" "BillingInterval";
