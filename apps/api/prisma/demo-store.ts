/// <reference types="bun" />

import { isImei } from '@myrophone/shared';
import { asType, type PrismaDb } from '../src/modules/auth/db-types';
import { hashPassword, verifyPassword } from '../src/modules/auth/password';
import { ensureTenantRbac } from '../src/modules/auth/tenant-bootstrap';
import {
  demoPhoneShelf,
  type DemoShelfReceipt,
} from './demo-phone-shelf';

export const demoTenantSlug = 'loja-demo-myrophone';
export const demoTenantName = 'Loja Demo MyroPhone';
export const demoOwnerEmail = 'dono@loja-demo.myrophone.test';
export const demoOwnerPassword = 'loja1234';
export const demoReaderEmail = 'leitor@loja-demo.myrophone.test';
export const demoReaderPassword = 'leitura123';

const demoOwnerName = 'Dono da Loja Demo';
const demoReaderName = 'Leitor da Loja Demo';
const demoOwnerPhone = '11988880001';
const demoReaderPhone = '11988880002';
const emailVerifiedAt = new Date('2026-01-15T12:00:00.000Z');

const readerGrantKeys = ['inventory.read', 'products.read'] as const;

type ProductType = 'PHONE' | 'ACCESSORY' | 'PART' | 'OTHER' | 'SUBSCRIPTION';
type PhonePlatform = 'ANDROID' | 'IPHONE';
type BillingInterval = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'YEARLY';
type StockStatus = 'IN_STOCK' | 'SOLD';

interface DemoProduct {
  key: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval?: BillingInterval;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
}

interface DemoPhoneUnit {
  productKey: string;
  imei: string;
  legacyImei?: string;
  unitCostCents: number;
  arrivedAt: string;
  status: StockStatus;
}

interface DemoLot {
  productKey: string;
  receivedAt: string;
  quantityReceived: number;
  quantityRemaining: number;
  unitCostCents: number;
}

const baseProducts: DemoProduct[] = [
  {
    key: 'a17-128',
    type: 'PHONE',
    platform: 'ANDROID',
    brand: 'Samsung',
    name: 'Galaxy A17',
    configuration: '128 GB, preto',
    salePriceCents: 129_900,
    isActive: true,
  },
  {
    key: 'a17-256',
    type: 'PHONE',
    platform: 'ANDROID',
    brand: 'Samsung',
    name: 'Galaxy A17',
    configuration: '256 GB, preto',
    salePriceCents: 149_900,
    isActive: true,
  },
  {
    key: 'moto-g86',
    type: 'PHONE',
    platform: 'ANDROID',
    brand: 'Motorola',
    name: 'Moto G86',
    configuration: '256 GB, verde',
    salePriceCents: 179_900,
    isActive: true,
  },
  {
    key: 'iphone-16',
    type: 'PHONE',
    platform: 'IPHONE',
    brand: 'Apple',
    name: 'iPhone 16',
    configuration: '128 GB, preto',
    salePriceCents: 549_900,
    isActive: true,
  },
  {
    key: 'a05s-inactive',
    type: 'PHONE',
    platform: 'ANDROID',
    brand: 'Samsung',
    name: 'Galaxy A05s',
    configuration: '64 GB, preto, fora de linha',
    salePriceCents: 69_900,
    isActive: false,
  },
  {
    key: 'case-a17',
    type: 'ACCESSORY',
    platform: null,
    brand: 'Samsung',
    name: 'Capinha silicone',
    configuration: 'Preta, compatível com Galaxy A17 128 GB e 256 GB',
    salePriceCents: 3_990,
    isActive: true,
  },
  {
    key: 'glass-a17',
    type: 'ACCESSORY',
    platform: null,
    brand: 'Samsung',
    name: 'Película de vidro',
    configuration: 'Compatível com Galaxy A17',
    salePriceCents: 2_990,
    isActive: true,
  },
  {
    key: 'earbud',
    type: 'ACCESSORY',
    platform: null,
    brand: 'Baseus',
    name: 'Fone Bluetooth Bowie',
    configuration: 'Compatível com Galaxy A17 e iPhone 16',
    salePriceCents: 8_990,
    isActive: true,
  },
  {
    key: 'case-iphone',
    type: 'ACCESSORY',
    platform: null,
    brand: 'Apple',
    name: 'Capinha silicone',
    configuration: 'Preta, compatível com iPhone 16',
    salePriceCents: 5_990,
    isActive: true,
  },
  {
    key: 'screen-a17',
    type: 'PART',
    platform: null,
    brand: 'Samsung',
    name: 'Tela',
    configuration:
      'Display completo, compatível com Galaxy A17 128 GB e 256 GB',
    salePriceCents: 28_900,
    isActive: true,
  },
  {
    key: 'battery-iphone',
    type: 'PART',
    platform: null,
    brand: 'Apple',
    name: 'Bateria',
    configuration: 'Compatível com iPhone 16',
    salePriceCents: 24_900,
    isActive: true,
  },
  {
    key: 'mount-inactive',
    type: 'OTHER',
    platform: null,
    brand: 'Genérica',
    name: 'Suporte veicular',
    configuration: 'Ventosa, fora de linha',
    salePriceCents: 1_990,
    isActive: false,
  },
  {
    key: 'plan-screen-monthly',
    type: 'SUBSCRIPTION',
    platform: null,
    billingInterval: 'MONTHLY',
    brand: 'MyroPhone',
    name: 'Proteção',
    configuration: 'Troca e reparo de tela',
    salePriceCents: 3_990,
    isActive: true,
  },
  {
    key: 'plan-film-biweekly',
    type: 'SUBSCRIPTION',
    platform: null,
    billingInterval: 'BIWEEKLY',
    brand: 'MyroPhone',
    name: 'Troca de película',
    configuration: 'Película nova a cada 14 dias',
    salePriceCents: 1_990,
    isActive: true,
  },
  {
    key: 'plan-support-yearly',
    type: 'SUBSCRIPTION',
    platform: null,
    billingInterval: 'YEARLY',
    brand: 'MyroPhone',
    name: 'Suporte',
    configuration: 'Atendimento e diagnóstico no ano',
    salePriceCents: 14_900,
    isActive: true,
  },
];

const demoUnits: DemoPhoneUnit[] = [
  {
    productKey: 'a17-128',
    imei: '990000000000010',
    legacyImei: '990000000000001',
    unitCostCents: 89_000,
    arrivedAt: '2026-10-02T13:00:00.000Z',
    status: 'IN_STOCK',
  },
  {
    productKey: 'a17-128',
    imei: '990000000000002',
    unitCostCents: 94_500,
    arrivedAt: '2026-10-21T13:00:00.000Z',
    status: 'IN_STOCK',
  },
  {
    productKey: 'a17-128',
    imei: '990000000000036',
    legacyImei: '990000000000003',
    unitCostCents: 86_000,
    arrivedAt: '2026-09-12T13:00:00.000Z',
    status: 'SOLD',
  },
  {
    productKey: 'a17-256',
    imei: '990000000000044',
    legacyImei: '990000000000004',
    unitCostCents: 108_500,
    arrivedAt: '2026-11-03T13:00:00.000Z',
    status: 'IN_STOCK',
  },
  {
    productKey: 'moto-g86',
    imei: '990000000000051',
    legacyImei: '990000000000005',
    unitCostCents: 131_000,
    arrivedAt: '2026-11-08T13:00:00.000Z',
    status: 'IN_STOCK',
  },
  {
    productKey: 'iphone-16',
    imei: '990000000000069',
    legacyImei: '990000000000006',
    unitCostCents: 412_000,
    arrivedAt: '2026-11-14T13:00:00.000Z',
    status: 'IN_STOCK',
  },
  {
    productKey: 'iphone-16',
    imei: '990000000000077',
    legacyImei: '990000000000007',
    unitCostCents: 438_000,
    arrivedAt: '2026-11-22T13:00:00.000Z',
    status: 'IN_STOCK',
  },
];

const demoLots: DemoLot[] = [
  {
    productKey: 'case-a17',
    receivedAt: '2026-10-06T14:00:00.000Z',
    quantityReceived: 24,
    quantityRemaining: 24,
    unitCostCents: 1_200,
  },
  {
    productKey: 'glass-a17',
    receivedAt: '2026-10-06T15:00:00.000Z',
    quantityReceived: 40,
    quantityRemaining: 23,
    unitCostCents: 800,
  },
  {
    productKey: 'earbud',
    receivedAt: '2026-11-04T14:00:00.000Z',
    quantityReceived: 15,
    quantityRemaining: 15,
    unitCostCents: 4_200,
  },
  {
    productKey: 'case-iphone',
    receivedAt: '2026-11-11T14:00:00.000Z',
    quantityReceived: 10,
    quantityRemaining: 6,
    unitCostCents: 1_900,
  },
  {
    productKey: 'screen-a17',
    receivedAt: '2026-10-28T14:00:00.000Z',
    quantityReceived: 5,
    quantityRemaining: 2,
    unitCostCents: 14_200,
  },
  {
    productKey: 'battery-iphone',
    receivedAt: '2026-11-19T14:00:00.000Z',
    quantityReceived: 4,
    quantityRemaining: 4,
    unitCostCents: 9_600,
  },
];

const demoProducts: DemoProduct[] = [
  ...baseProducts,
  ...demoPhoneShelf.products,
];

const demoShelfReceipts = demoPhoneShelf.receipts;

export interface DemoStoreSeedResult {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  ownerEmail: string;
  ownerPassword: string;
  readerEmail: string;
  readerPassword: string;
  products: number;
  inactiveProducts: number;
  productsByType: Record<string, number>;
  unitsInStock: number;
  unitsSold: number;
  lots: number;
  partialLots: number;
}

function assertDemoData(): void {
  const keys = new Set<string>();
  const productsByKey = new Map<string, DemoProduct>();

  for (const product of demoProducts) {
    if (keys.has(product.key)) {
      throw new Error(`Duplicate demo product key: ${product.key}`);
    }

    keys.add(product.key);
    productsByKey.set(product.key, product);

    if (product.type === 'PHONE' && !product.platform) {
      throw new Error(`Phone ${product.key} needs a platform.`);
    }

    if (product.type !== 'PHONE' && product.platform) {
      throw new Error(`Product ${product.key} cannot have a platform.`);
    }

    if (product.type === 'SUBSCRIPTION' && !product.billingInterval) {
      throw new Error(`Subscription ${product.key} needs a billing interval.`);
    }

    if (product.type !== 'SUBSCRIPTION' && product.billingInterval) {
      throw new Error(`Product ${product.key} cannot have a billing interval.`);
    }
  }

  const imeis = new Set<string>();
  const legacyImeis = new Set<string>();
  const currentImeis = new Set(demoUnits.map((unit) => unit.imei));

  for (const unit of demoUnits) {
    const product = productsByKey.get(unit.productKey);

    if (!product || product.type !== 'PHONE') {
      throw new Error(`Unknown phone product: ${unit.productKey}`);
    }

    if (!isImei(unit.imei) || imeis.has(unit.imei)) {
      throw new Error(`Invalid or duplicate IMEI: ${unit.imei}`);
    }

    imeis.add(unit.imei);

    if (!unit.legacyImei) {
      continue;
    }

    if (
      !/^\d{15}$/.test(unit.legacyImei) ||
      unit.legacyImei === unit.imei ||
      currentImeis.has(unit.legacyImei) ||
      legacyImeis.has(unit.legacyImei)
    ) {
      throw new Error(`Invalid legacy IMEI: ${unit.legacyImei}`);
    }

    legacyImeis.add(unit.legacyImei);
  }

  const lotCosts = new Set<string>();

  for (const lot of demoLots) {
    const product = productsByKey.get(lot.productKey);

    if (!product || product.type === 'PHONE' || product.type === 'SUBSCRIPTION') {
      throw new Error(`Unknown lot product: ${lot.productKey}`);
    }

    if (
      lot.quantityReceived < 1 ||
      lot.quantityRemaining < 0 ||
      lot.quantityRemaining > lot.quantityReceived
    ) {
      throw new Error(`Invalid lot quantity for ${lot.productKey}`);
    }

    const stamp = `${lot.productKey}:${lot.unitCostCents}`;

    if (lotCosts.has(stamp)) {
      throw new Error(`Duplicate lot cost for ${lot.productKey}`);
    }

    lotCosts.add(stamp);
  }

  const reservedImeis = new Set<string>([
    ...imeis,
    ...legacyImeis,
  ]);
  const shelfCosts = new Map<string, Set<number>>();
  let shelfUnits = 0;

  for (const receipt of demoShelfReceipts) {
    const product = productsByKey.get(receipt.productKey);

    if (!product || product.type !== 'PHONE') {
      throw new Error(`Unknown shelf phone: ${receipt.productKey}`);
    }

    if (receipt.imeis.length < 1) {
      throw new Error(`Empty shelf receipt for ${receipt.productKey}`);
    }

    const costs = shelfCosts.get(receipt.productKey) ?? new Set<number>();

    if (costs.has(receipt.unitCostCents)) {
      throw new Error(`Duplicate shelf cost for ${receipt.productKey}`);
    }

    costs.add(receipt.unitCostCents);
    shelfCosts.set(receipt.productKey, costs);

    for (const imei of receipt.imeis) {
      if (!isImei(imei) || reservedImeis.has(imei)) {
        throw new Error(`Invalid or duplicate shelf IMEI: ${imei}`);
      }

      reservedImeis.add(imei);
      shelfUnits += 1;
    }
  }

  const activePhones = demoProducts.filter(
    (product) => product.type === 'PHONE' && product.isActive,
  );
  const phoneBrands = new Set(activePhones.map((product) => product.brand));
  const phoneModels = new Set(
    activePhones.map((product) => `${product.brand}\u0000${product.name}`),
  );
  const unitsInStock =
    demoUnits.filter((unit) => unit.status === 'IN_STOCK').length + shelfUnits;

  if (phoneBrands.size !== 8 || phoneModels.size !== 24) {
    throw new Error(
      `Demo catalog should have 8 brands and 24 active models, found ${phoneBrands.size} brands and ${phoneModels.size} models.`,
    );
  }

  if (unitsInStock !== 300) {
    throw new Error(`Demo stock should have 300 phones, found ${unitsInStock}.`);
  }
}

async function passwordHashFor(
  password: string,
  currentHash: string | null,
): Promise<string> {
  if (currentHash && (await verifyPassword(password, currentHash))) {
    return currentHash;
  }

  return hashPassword(password);
}

async function ensureUser(
  prisma: PrismaDb,
  input: {
    email: string;
    password: string;
    name: string;
    phone: string;
    tenantId: string;
  },
): Promise<{ id: string; email: string }> {
  const email = input.email.trim().toLowerCase();
  const existing = asType<{ id: string; passwordHash: string } | null>(
    await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    }),
  );
  const passwordHash = await passwordHashFor(
    input.password,
    existing?.passwordHash ?? null,
  );
  const data = {
    name: input.name,
    phone: input.phone,
    passwordHash,
    isActive: true,
    emailVerifiedAt,
    lastTenantId: input.tenantId,
  };

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data,
    });

    return { id: existing.id, email };
  }

  const created = asType<{ id: string }>(
    await prisma.user.create({
      data: {
        email,
        ...data,
      },
      select: { id: true },
    }),
  );

  return { id: created.id, email };
}

async function ensureMembership(
  prisma: PrismaDb,
  input: {
    tenantId: string;
    userId: string;
    roleId: string;
    teamId: string;
    teamRole: 'LEADER' | 'MEMBER';
  },
): Promise<string> {
  const membership = asType<{ id: string }>(
    await prisma.membership.upsert({
      where: {
        tenantId_userId: {
          tenantId: input.tenantId,
          userId: input.userId,
        },
      },
      update: {
        roleId: input.roleId,
        status: 'ACTIVE',
      },
      create: {
        tenantId: input.tenantId,
        userId: input.userId,
        roleId: input.roleId,
        status: 'ACTIVE',
      },
      select: { id: true },
    }),
  );

  await prisma.teamMembership.upsert({
    where: {
      teamId_membershipId: {
        teamId: input.teamId,
        membershipId: membership.id,
      },
    },
    update: {
      role: input.teamRole,
    },
    create: {
      teamId: input.teamId,
      membershipId: membership.id,
      role: input.teamRole,
    },
  });

  return membership.id;
}

async function replaceReaderGrants(
  prisma: PrismaDb,
  membershipId: string,
): Promise<void> {
  await prisma.membershipPermissionGrant.deleteMany({
    where: { membershipId },
  });
  await prisma.membershipPermissionGrant.createMany({
    data: readerGrantKeys.map((permissionKey) => ({
      membershipId,
      permissionKey,
    })),
  });
}

async function upsertProduct(
  prisma: PrismaDb,
  tenantId: string,
  product: DemoProduct,
): Promise<string> {
  const existing = asType<{ id: string } | null>(
    await prisma.product.findFirst({
      where: {
        tenantId,
        type: product.type,
        brand: product.brand,
        name: product.name,
        configuration: product.configuration,
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    }),
  );
  const data = {
    platform: product.platform,
    billingInterval: product.billingInterval ?? null,
    salePriceCents: product.salePriceCents,
    isActive: product.isActive,
  };

  if (existing) {
    await prisma.product.update({
      where: { id: existing.id },
      data,
    });

    return existing.id;
  }

  const created = asType<{ id: string }>(
    await prisma.product.create({
      data: {
        tenantId,
        type: product.type,
        platform: product.platform,
        billingInterval: product.billingInterval ?? null,
        brand: product.brand,
        name: product.name,
        configuration: product.configuration,
        salePriceCents: product.salePriceCents,
        isActive: product.isActive,
      },
      select: { id: true },
    }),
  );

  return created.id;
}

async function findDemoUnit(
  prisma: PrismaDb,
  tenantId: string,
  imei: string,
): Promise<{ id: string; receiptId: string } | null> {
  return asType<{ id: string; receiptId: string } | null>(
    await prisma.stockUnit.findUnique({
      where: {
        tenantId_imei: {
          tenantId,
          imei,
        },
      },
      select: { id: true, receiptId: true },
    }),
  );
}

async function syncDemoUnit(
  prisma: PrismaDb,
  unitId: string,
  receiptId: string,
  productId: string,
  unit: DemoPhoneUnit,
): Promise<void> {
  const arrivedAt = new Date(unit.arrivedAt);

  await prisma.stockUnit.update({
    where: { id: unitId },
    data: {
      productId,
      imei: unit.imei,
      unitCostCents: unit.unitCostCents,
      arrivedAt,
      status: unit.status,
    },
  });
  await prisma.stockReceipt.update({
    where: { id: receiptId },
    data: {
      productId,
      receivedAt: arrivedAt,
    },
  });
}

async function deleteReplacedDemoUnit(
  prisma: PrismaDb,
  legacy: { id: string; receiptId: string },
): Promise<void> {
  await prisma.stockUnit.delete({ where: { id: legacy.id } });
  const remaining = asType<number>(
    await prisma.stockUnit.count({
      where: { receiptId: legacy.receiptId },
    }),
  );

  if (remaining > 0) {
    return;
  }

  const lot = asType<{ id: string } | null>(
    await prisma.stockLot.findUnique({
      where: { receiptId: legacy.receiptId },
      select: { id: true },
    }),
  );

  if (lot) {
    return;
  }

  await prisma.stockReceipt.delete({ where: { id: legacy.receiptId } });
}

async function upsertPhoneUnit(
  prisma: PrismaDb,
  tenantId: string,
  productId: string,
  unit: DemoPhoneUnit,
): Promise<void> {
  const current = await findDemoUnit(prisma, tenantId, unit.imei);
  const legacy =
    unit.legacyImei && unit.legacyImei !== unit.imei
      ? await findDemoUnit(prisma, tenantId, unit.legacyImei)
      : null;

  if (current) {
    await syncDemoUnit(prisma, current.id, current.receiptId, productId, unit);

    if (legacy && legacy.id !== current.id) {
      await deleteReplacedDemoUnit(prisma, legacy);
    }

    return;
  }

  if (legacy) {
    await syncDemoUnit(prisma, legacy.id, legacy.receiptId, productId, unit);
    return;
  }

  const arrivedAt = new Date(unit.arrivedAt);
  const receipt = asType<{ id: string }>(
    await prisma.stockReceipt.create({
      data: {
        tenantId,
        productId,
        receivedAt: arrivedAt,
      },
      select: { id: true },
    }),
  );

  await prisma.stockUnit.create({
    data: {
      tenantId,
      productId,
      receiptId: receipt.id,
      imei: unit.imei,
      unitCostCents: unit.unitCostCents,
      arrivedAt,
      status: unit.status,
    },
  });
}

async function upsertLot(
  prisma: PrismaDb,
  tenantId: string,
  productId: string,
  lot: DemoLot,
): Promise<void> {
  const receivedAt = new Date(lot.receivedAt);
  const existing = asType<{ id: string; receiptId: string } | null>(
    await prisma.stockLot.findFirst({
      where: {
        tenantId,
        productId,
        unitCostCents: lot.unitCostCents,
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, receiptId: true },
    }),
  );
  const quantities = {
    quantityReceived: lot.quantityReceived,
    quantityRemaining: lot.quantityRemaining,
    unitCostCents: lot.unitCostCents,
    receivedAt,
  };

  if (existing) {
    await prisma.stockLot.update({
      where: { id: existing.id },
      data: quantities,
    });
    await prisma.stockReceipt.update({
      where: { id: existing.receiptId },
      data: {
        productId,
        receivedAt,
      },
    });
    return;
  }

  const receipt = asType<{ id: string }>(
    await prisma.stockReceipt.create({
      data: {
        tenantId,
        productId,
        receivedAt,
      },
      select: { id: true },
    }),
  );

  await prisma.stockLot.create({
    data: {
      tenantId,
      productId,
      receiptId: receipt.id,
      ...quantities,
    },
  });
}

function chunkItems<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function removeEmptyPhoneReceipt(
  prisma: PrismaDb,
  receiptId: string,
): Promise<void> {
  const remaining = asType<number>(
    await prisma.stockUnit.count({
      where: { receiptId },
    }),
  );

  if (remaining > 0) {
    return;
  }

  const lot = asType<{ id: string } | null>(
    await prisma.stockLot.findUnique({
      where: { receiptId },
      select: { id: true },
    }),
  );

  if (lot) {
    return;
  }

  await prisma.stockReceipt.delete({ where: { id: receiptId } });
}

async function writePhoneReceipt(
  prisma: PrismaDb,
  tenantId: string,
  productId: string,
  receipt: DemoShelfReceipt,
): Promise<void> {
  const arrivedAt = new Date(receipt.receivedAt);
  const imeis = [...receipt.imeis];
  const existing = asType<Array<{ imei: string; receiptId: string }>>(
    await prisma.stockUnit.findMany({
      where: {
        tenantId,
        imei: { in: imeis },
      },
      select: { imei: true, receiptId: true },
    }),
  );
  const found = new Set(existing.map((unit) => unit.imei));
  const receiptIds = [...new Set(existing.map((unit) => unit.receiptId))];
  let receiptId = receiptIds[0];

  if (!receiptId) {
    const created = asType<{ id: string }>(
      await prisma.stockReceipt.create({
        data: {
          tenantId,
          productId,
          receivedAt: arrivedAt,
        },
        select: { id: true },
      }),
    );
    receiptId = created.id;
  } else {
    await prisma.stockReceipt.update({
      where: { id: receiptId },
      data: {
        productId,
        receivedAt: arrivedAt,
      },
    });
  }

  await prisma.stockUnit.updateMany({
    where: {
      tenantId,
      imei: { in: imeis },
    },
    data: {
      productId,
      receiptId,
      unitCostCents: receipt.unitCostCents,
      arrivedAt,
      status: 'IN_STOCK',
    },
  });

  const missing = imeis.filter((imei) => !found.has(imei));

  if (missing.length > 0) {
    await prisma.stockUnit.createMany({
      data: missing.map((imei) => ({
        tenantId,
        productId,
        receiptId,
        imei,
        unitCostCents: receipt.unitCostCents,
        arrivedAt,
        status: 'IN_STOCK',
      })),
    });
  }

  const stray = receiptIds.filter((id) => id !== receiptId);

  if (stray.length === 0) {
    return;
  }

  await Promise.all(
    stray.map((id) => removeEmptyPhoneReceipt(prisma, id)),
  );
}

async function upsertPhoneReceipt(
  prisma: PrismaDb,
  tenantId: string,
  productId: string,
  receipt: DemoShelfReceipt,
): Promise<void> {
  await prisma.$transaction((transaction) =>
    writePhoneReceipt(transaction, tenantId, productId, receipt),
  );
}

async function seedPhoneReceipts(
  prisma: PrismaDb,
  tenantId: string,
  productIds: ReadonlyMap<string, string>,
): Promise<void> {
  const chunks = chunkItems(demoShelfReceipts, 8);

  await chunks.reduce<Promise<void>>(
    (previous, chunk) =>
      previous.then(() =>
        Promise.all(
          chunk.map((receipt) => {
            const productId = productIds.get(receipt.productKey);

            if (!productId) {
              return Promise.reject(
                new Error(`Missing product ${receipt.productKey}`),
              );
            }

            return upsertPhoneReceipt(prisma, tenantId, productId, receipt);
          }),
        ).then(() => undefined),
      ),
    Promise.resolve(),
  );
}

async function countDemoStore(
  prisma: PrismaDb,
  tenantId: string,
): Promise<
  Pick<
    DemoStoreSeedResult,
    | 'products'
    | 'inactiveProducts'
    | 'productsByType'
    | 'unitsInStock'
    | 'unitsSold'
    | 'lots'
    | 'partialLots'
  >
> {
  const [products, units, lots] = await Promise.all([
    prisma.product.findMany({
      where: { tenantId },
      select: { type: true, isActive: true },
    }),
    prisma.stockUnit.findMany({
      where: { tenantId },
      select: { status: true },
    }),
    prisma.stockLot.findMany({
      where: { tenantId },
      select: { quantityReceived: true, quantityRemaining: true },
    }),
  ]);
  const productRows =
    asType<Array<{ type: string; isActive: boolean }>>(products);
  const unitRows = asType<Array<{ status: string }>>(units);
  const lotRows =
    asType<Array<{ quantityReceived: number; quantityRemaining: number }>>(
      lots,
    );
  const productsByType: Record<string, number> = {};

  for (const product of productRows) {
    productsByType[product.type] = (productsByType[product.type] ?? 0) + 1;
  }

  return {
    products: productRows.length,
    inactiveProducts: productRows.filter((product) => !product.isActive).length,
    productsByType,
    unitsInStock: unitRows.filter((unit) => unit.status === 'IN_STOCK').length,
    unitsSold: unitRows.filter((unit) => unit.status === 'SOLD').length,
    lots: lotRows.length,
    partialLots: lotRows.filter(
      (lot) => lot.quantityRemaining < lot.quantityReceived,
    ).length,
  };
}

export async function seedDemoStore(
  prisma: PrismaDb,
): Promise<DemoStoreSeedResult> {
  assertDemoData();

  const tenant = asType<{ id: string; slug: string }>(
    await prisma.tenant.upsert({
      where: { slug: demoTenantSlug },
      update: {
        name: demoTenantName,
        description:
          'Loja de celular de demonstração para desenvolvimento local.',
      },
      create: {
        name: demoTenantName,
        slug: demoTenantSlug,
        description:
          'Loja de celular de demonstração para desenvolvimento local.',
      },
      select: { id: true, slug: true },
    }),
  );
  const roleIds = await ensureTenantRbac(prisma, tenant.id);
  const team = asType<{ id: string }>(
    await prisma.team.upsert({
      where: {
        tenantId_slug: {
          tenantId: tenant.id,
          slug: 'geral',
        },
      },
      update: { isActive: true, name: 'Geral' },
      create: {
        tenantId: tenant.id,
        slug: 'geral',
        name: 'Geral',
        isActive: true,
      },
      select: { id: true },
    }),
  );
  const owner = await ensureUser(prisma, {
    email: demoOwnerEmail,
    password: demoOwnerPassword,
    name: demoOwnerName,
    phone: demoOwnerPhone,
    tenantId: tenant.id,
  });
  const reader = await ensureUser(prisma, {
    email: demoReaderEmail,
    password: demoReaderPassword,
    name: demoReaderName,
    phone: demoReaderPhone,
    tenantId: tenant.id,
  });

  await ensureMembership(prisma, {
    tenantId: tenant.id,
    userId: owner.id,
    roleId: roleIds.OWNER,
    teamId: team.id,
    teamRole: 'LEADER',
  });
  const readerMembershipId = await ensureMembership(prisma, {
    tenantId: tenant.id,
    userId: reader.id,
    roleId: roleIds.USER,
    teamId: team.id,
    teamRole: 'MEMBER',
  });

  await replaceReaderGrants(prisma, readerMembershipId);

  const productEntries = await Promise.all(
    demoProducts.map(async (product) => {
      const id = await upsertProduct(prisma, tenant.id, product);
      return [product.key, id] as const;
    }),
  );
  const productIds = new Map<string, string>(productEntries);

  await Promise.all([
    ...demoUnits.map(async (unit) => {
      const productId = productIds.get(unit.productKey);

      if (!productId) {
        throw new Error(`Missing product ${unit.productKey}`);
      }

      await upsertPhoneUnit(prisma, tenant.id, productId, unit);
    }),
    ...demoLots.map(async (lot) => {
      const productId = productIds.get(lot.productKey);

      if (!productId) {
        throw new Error(`Missing product ${lot.productKey}`);
      }

      await upsertLot(prisma, tenant.id, productId, lot);
    }),
  ]);
  await seedPhoneReceipts(prisma, tenant.id, productIds);

  const counts = await countDemoStore(prisma, tenant.id);

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: demoTenantName,
    ownerEmail: owner.email,
    ownerPassword: demoOwnerPassword,
    readerEmail: reader.email,
    readerPassword: demoReaderPassword,
    ...counts,
  };
}
