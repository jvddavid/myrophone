import { getPrisma } from '../../core/db/prisma';
import { AppError } from '../../core/errors/app-error';
import { asType, type PrismaDb } from '../auth/db-types';
import { isUniqueViolation } from '../auth/input-rules';
import type { RequestMeta } from '../auth/request-meta';
import {
  type BillingInterval,
  type PhonePlatform,
  type ProductType,
  parseProductWrite,
  parseReceiptInput,
} from './rules';

export interface ProductView {
  id: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ProductRow {
  id: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductBody {
  type?: unknown;
  platform?: unknown;
  billingInterval?: unknown;
  brand?: unknown;
  name?: unknown;
  configuration?: unknown;
  salePriceCents?: unknown;
  isActive?: unknown;
}

export interface ReceiptBody {
  productId: unknown;
  receivedAt: unknown;
  quantity?: unknown;
  unitCostCents?: unknown;
  units?: unknown;
}

export interface ReceiptView {
  id: string;
  productId: string;
  receivedAt: string;
  kind: 'phone' | 'quantity';
  unitCount: number | null;
  quantity: number | null;
  unitCostCents: number | null;
}

export interface PhoneStockView {
  id: string;
  imei: string;
  unitCostCents: number;
  arrivedAt: string;
  status: 'IN_STOCK' | 'SOLD';
  product: {
    id: string;
    brand: string;
    name: string;
    configuration: string;
    platform: PhonePlatform | null;
    salePriceCents: number;
  };
}

export interface StockBalanceView {
  id: string;
  quantityReceived: number;
  quantityRemaining: number;
  unitCostCents: number;
  receivedAt: string;
  product: {
    id: string;
    type: ProductType;
    brand: string;
    name: string;
    configuration: string;
    salePriceCents: number;
  };
}

interface PhoneStockRow {
  id: string;
  imei: string;
  unitCostCents: number;
  arrivedAt: Date;
  status: 'IN_STOCK' | 'SOLD';
  product: PhoneStockView['product'];
}

interface StockBalanceRow {
  id: string;
  quantityReceived: number;
  quantityRemaining: number;
  unitCostCents: number;
  receivedAt: Date;
  product: StockBalanceView['product'];
}

const productOrder = [
  { brand: 'asc' as const },
  { name: 'asc' as const },
  { configuration: 'asc' as const },
];

function toProduct(row: ProductRow): ProductView {
  return {
    id: row.id,
    type: row.type,
    platform: row.platform,
    billingInterval: row.billingInterval,
    brand: row.brand,
    name: row.name,
    configuration: row.configuration,
    salePriceCents: row.salePriceCents,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function notFound(): AppError {
  return new AppError({
    statusCode: 404,
    code: 'PRODUCT_NOT_FOUND',
    message: 'Product was not found in this company.',
  });
}

async function findProduct(
  db: PrismaDb,
  tenantId: string,
  productId: string,
): Promise<ProductRow> {
  const row = asType<ProductRow | null>(
    await db.product.findFirst({
      where: { id: productId, tenantId },
    }),
  );

  if (!row) {
    throw notFound();
  }

  return row;
}

export async function listProducts(tenantId: string): Promise<ProductView[]> {
  const prisma = await getPrisma();
  const rows = asType<ProductRow[]>(
    await prisma.product.findMany({
      where: { tenantId },
      orderBy: productOrder,
    }),
  );

  return rows.map(toProduct);
}

export async function getProduct(
  tenantId: string,
  productId: string,
): Promise<ProductView> {
  const prisma = await getPrisma();
  return toProduct(await findProduct(prisma, tenantId, productId));
}

export async function createProduct(
  input: {
    tenantId: string;
    actorUserId: string;
    body: ProductBody;
  },
  requestMeta: RequestMeta,
): Promise<ProductView> {
  const write = parseProductWrite({
    type: input.body.type,
    platform: input.body.platform,
    billingInterval: input.body.billingInterval,
    brand: input.body.brand,
    name: input.body.name,
    configuration: input.body.configuration,
    salePriceCents: input.body.salePriceCents,
    isActive: input.body.isActive,
  });
  const prisma = await getPrisma();
  const created = await prisma.$transaction(async (transaction) => {
    const row = asType<ProductRow>(
      await transaction.product.create({
        data: {
          tenantId: input.tenantId,
          type: write.type,
          platform: write.platform,
          billingInterval: write.billingInterval,
          brand: write.brand,
          name: write.name,
          configuration: write.configuration,
          salePriceCents: write.salePriceCents,
          isActive: write.isActive,
        },
      }),
    );

    await transaction.actionLog.create({
      data: {
        tenantId: input.tenantId,
        actorUserId: input.actorUserId,
        action: 'products.create',
        entityType: 'product',
        entityId: row.id,
        metadata: {
          type: write.type,
          platform: write.platform,
          billingInterval: write.billingInterval,
          salePriceCents: write.salePriceCents,
        },
        ipAddress: requestMeta.ipAddress,
        userAgent: requestMeta.userAgent,
      },
    });

    return row;
  });

  return toProduct(created);
}

export async function updateProduct(
  input: {
    tenantId: string;
    actorUserId: string;
    productId: string;
    body: ProductBody;
  },
  requestMeta: RequestMeta,
): Promise<ProductView> {
  const prisma = await getPrisma();
  const current = await findProduct(prisma, input.tenantId, input.productId);
  const nextType = input.body.type ?? current.type;
  const nextPlatform =
    nextType === 'PHONE'
      ? input.body.platform !== undefined
        ? input.body.platform
        : current.platform
      : input.body.platform !== undefined
        ? input.body.platform
        : null;
  const nextBillingInterval =
    nextType === 'SUBSCRIPTION'
      ? input.body.billingInterval !== undefined
        ? input.body.billingInterval
        : current.billingInterval
      : input.body.billingInterval !== undefined
        ? input.body.billingInterval
        : null;
  const write = parseProductWrite({
    type: nextType,
    platform: nextPlatform,
    billingInterval: nextBillingInterval,
    brand: input.body.brand ?? current.brand,
    name: input.body.name ?? current.name,
    configuration: input.body.configuration ?? current.configuration,
    salePriceCents: input.body.salePriceCents ?? current.salePriceCents,
    isActive: input.body.isActive ?? current.isActive,
  });

  if (write.type !== current.type) {
    const [unitCount, lotCount] = await Promise.all([
      prisma.stockUnit.count({
        where: { tenantId: input.tenantId, productId: current.id },
      }),
      prisma.stockLot.count({
        where: { tenantId: input.tenantId, productId: current.id },
      }),
    ]);

    if (asType<number>(unitCount) + asType<number>(lotCount) > 0) {
      throw new AppError({
        statusCode: 409,
        code: 'PRODUCT_TYPE_LOCKED',
        message:
          'A product with stock cannot change type. Deactivate it instead.',
      });
    }
  }

  const updated = await prisma.$transaction(async (transaction) => {
    const row = asType<ProductRow>(
      await transaction.product.update({
        where: { id: current.id },
        data: {
          type: write.type,
          platform: write.platform,
          billingInterval: write.billingInterval,
          brand: write.brand,
          name: write.name,
          configuration: write.configuration,
          salePriceCents: write.salePriceCents,
          isActive: write.isActive,
        },
      }),
    );

    await transaction.actionLog.create({
      data: {
        tenantId: input.tenantId,
        actorUserId: input.actorUserId,
        action: 'products.update',
        entityType: 'product',
        entityId: row.id,
        metadata: {
          type: write.type,
          billingInterval: write.billingInterval,
          isActive: write.isActive,
          salePriceCents: write.salePriceCents,
        },
        ipAddress: requestMeta.ipAddress,
        userAgent: requestMeta.userAgent,
      },
    });

    return row;
  });

  return toProduct(updated);
}

async function assertImeisAvailable(
  db: PrismaDb,
  tenantId: string,
  imeis: readonly string[],
): Promise<void> {
  const existing = asType<Array<{ imei: string }>>(
    await db.stockUnit.findMany({
      where: { tenantId, imei: { in: [...imeis] } },
      select: { imei: true },
    }),
  );

  if (existing.length === 0) {
    return;
  }

  throw new AppError({
    statusCode: 409,
    code: 'IMEI_ALREADY_REGISTERED',
    message: 'This IMEI is already registered in the company.',
    details: {
      imeis: existing
        .map((row) => row.imei)
        .sort((left, right) => left.localeCompare(right)),
    },
  });
}

export async function receiveStock(
  input: {
    tenantId: string;
    actorUserId: string;
    body: ReceiptBody;
  },
  requestMeta: RequestMeta,
): Promise<ReceiptView> {
  if (
    typeof input.body.productId !== 'string' ||
    input.body.productId.length === 0
  ) {
    throw new AppError({
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'Product is required.',
    });
  }

  const prisma = await getPrisma();
  const product = await findProduct(
    prisma,
    input.tenantId,
    input.body.productId,
  );

  if (product.type === 'SUBSCRIPTION') {
    throw new AppError({
      statusCode: 422,
      code: 'SUBSCRIPTION_NOT_STOCKED',
      message: 'A subscription is not received into stock.',
    });
  }

  if (!product.isActive) {
    throw new AppError({
      statusCode: 422,
      code: 'PRODUCT_INACTIVE',
      message: 'Inactive products cannot receive stock.',
    });
  }

  const receipt = parseReceiptInput(product.type, {
    receivedAt: input.body.receivedAt,
    quantity: input.body.quantity,
    unitCostCents: input.body.unitCostCents,
    units: input.body.units,
  });

  if (receipt.kind === 'phone') {
    await assertImeisAvailable(
      prisma,
      input.tenantId,
      receipt.units.map((unit) => unit.imei),
    );
  }

  try {
    return await prisma.$transaction(async (transaction) => {
      const created = asType<{ id: string }>(
        await transaction.stockReceipt.create({
          data: {
            tenantId: input.tenantId,
            productId: product.id,
            receivedAt: receipt.receivedAt,
          },
          select: { id: true },
        }),
      );

      if (receipt.kind === 'phone') {
        await transaction.stockUnit.createMany({
          data: receipt.units.map((unit) => ({
            tenantId: input.tenantId,
            productId: product.id,
            receiptId: created.id,
            imei: unit.imei,
            unitCostCents: unit.unitCostCents,
            arrivedAt: receipt.receivedAt,
            status: 'IN_STOCK',
          })),
        });
      } else {
        await transaction.stockLot.create({
          data: {
            tenantId: input.tenantId,
            productId: product.id,
            receiptId: created.id,
            quantityReceived: receipt.quantity,
            quantityRemaining: receipt.quantity,
            unitCostCents: receipt.unitCostCents,
            receivedAt: receipt.receivedAt,
          },
        });
      }

      await transaction.actionLog.create({
        data: {
          tenantId: input.tenantId,
          actorUserId: input.actorUserId,
          action: 'inventory.receive',
          entityType: 'stock_receipt',
          entityId: created.id,
          metadata: {
            productId: product.id,
            kind: receipt.kind,
            unitCount: receipt.kind === 'phone' ? receipt.units.length : null,
            quantity: receipt.kind === 'quantity' ? receipt.quantity : null,
          },
          ipAddress: requestMeta.ipAddress,
          userAgent: requestMeta.userAgent,
        },
      });

      return {
        id: created.id,
        productId: product.id,
        receivedAt: receipt.receivedAt.toISOString(),
        kind: receipt.kind,
        unitCount: receipt.kind === 'phone' ? receipt.units.length : null,
        quantity: receipt.kind === 'quantity' ? receipt.quantity : null,
        unitCostCents:
          receipt.kind === 'quantity' ? receipt.unitCostCents : null,
      };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError({
        statusCode: 409,
        code: 'IMEI_ALREADY_REGISTERED',
        message: 'This IMEI is already registered in the company.',
      });
    }

    throw error;
  }
}

export async function listStock(tenantId: string): Promise<{
  phones: PhoneStockView[];
  balances: StockBalanceView[];
}> {
  const prisma = await getPrisma();
  const [phoneRows, balanceRows] = await Promise.all([
    prisma.stockUnit.findMany({
      where: { tenantId, status: 'IN_STOCK' },
      orderBy: [{ arrivedAt: 'desc' }, { imei: 'asc' }],
      select: {
        id: true,
        imei: true,
        unitCostCents: true,
        arrivedAt: true,
        status: true,
        product: {
          select: {
            id: true,
            brand: true,
            name: true,
            configuration: true,
            platform: true,
            salePriceCents: true,
          },
        },
      },
    }),
    prisma.stockLot.findMany({
      where: {
        tenantId,
        quantityRemaining: { gt: 0 },
        product: { type: { not: 'SUBSCRIPTION' } },
      },
      orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        quantityReceived: true,
        quantityRemaining: true,
        unitCostCents: true,
        receivedAt: true,
        product: {
          select: {
            id: true,
            type: true,
            brand: true,
            name: true,
            configuration: true,
            salePriceCents: true,
          },
        },
      },
    }),
  ]);

  return {
    phones: asType<PhoneStockRow[]>(phoneRows).map((row) => ({
      id: row.id,
      imei: row.imei,
      unitCostCents: row.unitCostCents,
      arrivedAt: row.arrivedAt.toISOString(),
      status: row.status,
      product: row.product,
    })),
    balances: asType<StockBalanceRow[]>(balanceRows).map((row) => ({
      id: row.id,
      quantityReceived: row.quantityReceived,
      quantityRemaining: row.quantityRemaining,
      unitCostCents: row.unitCostCents,
      receivedAt: row.receivedAt.toISOString(),
      product: row.product,
    })),
  };
}
