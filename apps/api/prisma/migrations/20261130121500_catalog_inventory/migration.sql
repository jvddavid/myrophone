-- Catalog products and company stock.
-- Sale price stays on the product. Unit cost stays on each phone or quantity lot.
-- Existing admins receive the new catalog and stock permissions.
-- Existing viewers receive the read keys. Owners already imply the full catalog.

-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('PHONE', 'ACCESSORY', 'PART', 'OTHER');

-- CreateEnum
CREATE TYPE "PhonePlatform" AS ENUM ('ANDROID', 'IPHONE');

-- CreateEnum
CREATE TYPE "StockUnitStatus" AS ENUM ('IN_STOCK', 'SOLD');

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "type" "ProductType" NOT NULL,
    "platform" "PhonePlatform",
    "brand" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "configuration" TEXT NOT NULL,
    "salePriceCents" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockReceipt" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockUnit" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "imei" TEXT NOT NULL,
    "unitCostCents" INTEGER NOT NULL,
    "arrivedAt" TIMESTAMP(3) NOT NULL,
    "status" "StockUnitStatus" NOT NULL DEFAULT 'IN_STOCK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "quantityReceived" INTEGER NOT NULL,
    "quantityRemaining" INTEGER NOT NULL,
    "unitCostCents" INTEGER NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Product_tenantId_isActive_idx" ON "Product"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "Product_tenantId_type_idx" ON "Product"("tenantId", "type");

-- CreateIndex
CREATE INDEX "StockReceipt_tenantId_receivedAt_idx" ON "StockReceipt"("tenantId", "receivedAt");

-- CreateIndex
CREATE INDEX "StockReceipt_productId_idx" ON "StockReceipt"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "StockUnit_tenantId_imei_key" ON "StockUnit"("tenantId", "imei");

-- CreateIndex
CREATE INDEX "StockUnit_tenantId_status_idx" ON "StockUnit"("tenantId", "status");

-- CreateIndex
CREATE INDEX "StockUnit_productId_idx" ON "StockUnit"("productId");

-- CreateIndex
CREATE INDEX "StockUnit_receiptId_idx" ON "StockUnit"("receiptId");

-- CreateIndex
CREATE UNIQUE INDEX "StockLot_receiptId_key" ON "StockLot"("receiptId");

-- CreateIndex
CREATE INDEX "StockLot_tenantId_productId_idx" ON "StockLot"("tenantId", "productId");

-- CreateIndex
CREATE INDEX "StockLot_productId_idx" ON "StockLot"("productId");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockUnit" ADD CONSTRAINT "StockUnit_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockUnit" ADD CONSTRAINT "StockUnit_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockUnit" ADD CONSTRAINT "StockUnit_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "StockReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "StockReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Admins of companies that already exist can open catalog and stock.
INSERT INTO "CompanyPermissionTemplate" ("tenantId", "role", "permissionKey")
SELECT "Tenant"."id", 'ADMIN'::"RoleName", keys.key
FROM "Tenant"
CROSS JOIN (
    VALUES
        ('products.read'),
        ('products.manage'),
        ('inventory.read'),
        ('inventory.manage')
) AS keys(key)
ON CONFLICT DO NOTHING;

INSERT INTO "CompanyPermissionTemplate" ("tenantId", "role", "permissionKey")
SELECT "Tenant"."id", 'USER'::"RoleName", keys.key
FROM "Tenant"
CROSS JOIN (
    VALUES
        ('products.read'),
        ('inventory.read')
) AS keys(key)
ON CONFLICT DO NOTHING;

INSERT INTO "MembershipPermissionGrant" ("membershipId", "permissionKey")
SELECT "Membership"."id", keys.key
FROM "Membership"
INNER JOIN "Role" ON "Role"."id" = "Membership"."roleId"
CROSS JOIN (
    VALUES
        ('products.read'),
        ('products.manage'),
        ('inventory.read'),
        ('inventory.manage')
) AS keys(key)
WHERE "Role"."name" = 'ADMIN'::"RoleName"
ON CONFLICT DO NOTHING;

INSERT INTO "MembershipPermissionGrant" ("membershipId", "permissionKey")
SELECT "Membership"."id", keys.key
FROM "Membership"
INNER JOIN "Role" ON "Role"."id" = "Membership"."roleId"
CROSS JOIN (
    VALUES
        ('products.read'),
        ('inventory.read')
) AS keys(key)
WHERE "Role"."name" = 'USER'::"RoleName"
ON CONFLICT DO NOTHING;
