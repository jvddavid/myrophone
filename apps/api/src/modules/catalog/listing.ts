import { getPrisma } from '../../core/db/prisma';
import { asType, type PrismaDb } from '../auth/db-types';
import {
  type PhonePlatform,
  type ProductType,
  phonePlatforms,
  productTypes,
} from './rules';
import type { PhoneStockView, ProductView, StockBalanceView } from './service';

const maxListPageSize = 50;
const defaultModelPageSize = 9;
const defaultStockPageSize = 20;

const productOrder = [
  { brand: 'asc' as const },
  { name: 'asc' as const },
  { configuration: 'asc' as const },
];

const phoneSelect = {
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
} as const;

const balanceSelect = {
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
} as const;

export interface ProductListInput {
  page?: number;
  pageSize?: number;
  type?: ProductType;
  platform?: PhonePlatform;
  q?: string;
  brand?: string;
}

export interface ProductListPage {
  items: ProductView[];
  page: number;
  pageSize: number;
  total: number;
  type: ProductType | null;
  platform: PhonePlatform | null;
  brands: string[];
  typeCounts: Record<ProductType, number>;
  platformCounts: Record<PhonePlatform, number>;
  platformMatches: Record<PhonePlatform, number>;
}

export interface StockListInput {
  kind?: 'phones' | 'balances';
  page?: number;
  pageSize?: number;
  q?: string;
  brand?: string;
}

export interface StockListPage {
  kind: 'phones' | 'balances';
  items: PhoneStockView[] | StockBalanceView[];
  page: number;
  pageSize: number;
  total: number;
  brands: string[];
  phonesTotal: number;
  balancesTotal: number;
}

interface ProductRow {
  id: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: ProductView['billingInterval'];
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface ModelFilter {
  tenantId: string;
  type?: ProductType;
  platform?: PhonePlatform;
  brand: string | null;
  q: string | null;
}

interface ModelKey {
  type: ProductType;
  platform: PhonePlatform | null;
  brand: string;
  name: string;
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

function readCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value);
  }

  return 0;
}

function asPositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.floor(value);
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value);

    return parsed >= 1 ? parsed : undefined;
  }

  return undefined;
}

function listWindow(
  page: unknown,
  pageSize: unknown,
  fallback: number,
): { page: number; pageSize: number } {
  return {
    page: asPositiveInt(page) ?? 1,
    pageSize: Math.min(maxListPageSize, asPositiveInt(pageSize) ?? fallback),
  };
}

function cleanTerm(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  const term = value.trim().replace(/\s+/g, ' ');

  return term.length > 0 ? term : null;
}

function cleanBrand(value: string | undefined): string | null {
  const term = cleanTerm(value);

  if (!term || term.toLocaleLowerCase('pt-BR') === 'todas') {
    return null;
  }

  return term;
}

function likeContains(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function isProductType(value: string): value is ProductType {
  return productTypes.some((type) => type === value);
}

function isPlatform(value: string): value is PhonePlatform {
  return phonePlatforms.some((platform) => platform === value);
}

function emptyTypeCounts(): Record<ProductType, number> {
  return {
    PHONE: 0,
    ACCESSORY: 0,
    PART: 0,
    SUBSCRIPTION: 0,
    OTHER: 0,
  };
}

function emptyPlatformCounts(): Record<PhonePlatform, number> {
  return { ANDROID: 0, IPHONE: 0 };
}

function queryRaw<T>(
  db: PrismaDb,
  sql: string,
  values: readonly unknown[],
): Promise<T> {
  const client = db as PrismaDb & {
    $queryRawUnsafe: (query: string, ...params: unknown[]) => Promise<T>;
  };

  return client.$queryRawUnsafe(sql, ...values);
}

function modelFilterSql(filter: ModelFilter): {
  where: string;
  values: unknown[];
} {
  const values: unknown[] = [filter.tenantId];
  const clauses = ['"tenantId" = $1'];

  if (filter.type) {
    values.push(filter.type);
    clauses.push(`"type" = $${values.length}::"ProductType"`);
  }

  if (filter.platform) {
    values.push(filter.platform);
    clauses.push(`"platform" = $${values.length}::"PhonePlatform"`);
  }

  if (filter.brand) {
    values.push(filter.brand);
    clauses.push(`lower(btrim("brand")) = lower(btrim($${values.length}))`);
  }

  if (filter.q) {
    values.push(likeContains(filter.q));
    const pattern = `$${values.length}`;
    clauses.push(
      `("brand" ILIKE ${pattern} ESCAPE '\\' OR "name" ILIKE ${pattern} ESCAPE '\\' OR "configuration" ILIKE ${pattern} ESCAPE '\\')`,
    );
  }

  return { where: clauses.join(' AND '), values };
}

function matchedProductsCte(whereSql: string): string {
  return `
    WITH matched AS (
      SELECT
        "id",
        "type",
        "platform",
        "brand",
        "name",
        lower(btrim(regexp_replace("brand", '[[:space:]]+', ' ', 'g'))) AS brand_key,
        lower(btrim(regexp_replace("name", '[[:space:]]+', ' ', 'g'))) AS name_key
      FROM "Product"
      WHERE ${whereSql}
    )
  `;
}

async function countModels(db: PrismaDb, filter: ModelFilter): Promise<number> {
  const { where, values } = modelFilterSql(filter);
  const rows = await queryRaw<Array<{ total: unknown }>>(
    db,
    `${matchedProductsCte(where)}
     SELECT COUNT(*)::int AS total
     FROM (
       SELECT 1
       FROM matched
       GROUP BY "type", "platform", brand_key, name_key
     ) AS models`,
    values,
  );

  return readCount(rows[0]?.total);
}

async function pageModelKeys(
  db: PrismaDb,
  filter: ModelFilter,
  page: number,
  pageSize: number,
): Promise<ModelKey[]> {
  const { where, values } = modelFilterSql(filter);
  const limitIndex = values.length + 1;
  const offsetIndex = values.length + 2;
  const rows = await queryRaw<
    Array<{ type: string; platform: string; brand: string; name: string }>
  >(
    db,
    `${matchedProductsCte(where)}
     SELECT type, platform, brand, name
     FROM (
       SELECT DISTINCT ON ("type", "platform", brand_key, name_key)
         "type"::text AS type,
         COALESCE("platform"::text, '') AS platform,
         "brand" AS brand,
         "name" AS name,
         brand_key,
         name_key
       FROM matched
       ORDER BY "type", "platform", brand_key, name_key, "id" ASC
     ) AS models
     ORDER BY name_key ASC, brand_key ASC, type ASC, platform ASC
     LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    [...values, pageSize, (page - 1) * pageSize],
  );

  return rows.flatMap((row) => {
    if (!isProductType(row.type)) {
      return [];
    }

    return [
      {
        type: row.type,
        platform: isPlatform(row.platform) ? row.platform : null,
        brand: row.brand,
        name: row.name,
      },
    ];
  });
}

async function catalogSummary(
  db: PrismaDb,
  tenantId: string,
): Promise<{
  typeCounts: Record<ProductType, number>;
  platformCounts: Record<PhonePlatform, number>;
}> {
  const rows = await queryRaw<
    Array<{ type: string; platform: string; total: unknown }>
  >(
    db,
    `
      SELECT grouped.type AS type, grouped.platform AS platform, COUNT(*)::int AS total
      FROM (
        SELECT
          "type"::text AS type,
          COALESCE("platform"::text, '') AS platform
        FROM "Product"
        WHERE "tenantId" = $1
        GROUP BY
          "type",
          "platform",
          lower(btrim(regexp_replace("brand", '[[:space:]]+', ' ', 'g'))),
          lower(btrim(regexp_replace("name", '[[:space:]]+', ' ', 'g')))
      ) AS grouped
      GROUP BY grouped.type, grouped.platform
    `,
    [tenantId],
  );
  const typeCounts = emptyTypeCounts();
  const platformCounts = emptyPlatformCounts();

  for (const row of rows) {
    const count = readCount(row.total);

    if (isProductType(row.type)) {
      typeCounts[row.type] += count;
    }

    if (row.type === 'PHONE' && isPlatform(row.platform)) {
      platformCounts[row.platform] += count;
    }
  }

  return { typeCounts, platformCounts };
}

async function platformMatchCounts(
  db: PrismaDb,
  filter: ModelFilter,
): Promise<Record<PhonePlatform, number>> {
  const { where, values } = modelFilterSql(filter);
  const rows = await queryRaw<Array<{ platform: string; total: unknown }>>(
    db,
    `${matchedProductsCte(where)}
     SELECT grouped.platform AS platform, COUNT(*)::int AS total
     FROM (
       SELECT COALESCE("platform"::text, '') AS platform
       FROM matched
       GROUP BY "platform", brand_key, name_key
     ) AS grouped
     GROUP BY grouped.platform`,
    values,
  );
  const matches = emptyPlatformCounts();

  for (const row of rows) {
    if (isPlatform(row.platform)) {
      matches[row.platform] = readCount(row.total);
    }
  }

  return matches;
}

async function listBrands(
  db: PrismaDb,
  tenantId: string,
  type: ProductType | undefined,
): Promise<string[]> {
  const where: Record<string, unknown> = { tenantId };

  if (type) {
    where.type = type;
  }

  const rows = asType<Array<{ brand: string }>>(
    await db.product.findMany({
      where,
      distinct: ['brand'],
      select: { brand: true },
    }),
  );

  return rows
    .map((row) => row.brand)
    .sort((left, right) => left.localeCompare(right, 'pt-BR'));
}

async function productsForModels(
  db: PrismaDb,
  tenantId: string,
  keys: readonly ModelKey[],
): Promise<ProductView[]> {
  if (keys.length === 0) {
    return [];
  }

  const rows = asType<ProductRow[]>(
    await db.product.findMany({
      where: {
        tenantId,
        OR: keys.map((key) => ({
          type: key.type,
          platform: key.platform,
          brand: { equals: key.brand, mode: 'insensitive' },
          name: { equals: key.name, mode: 'insensitive' },
        })),
      },
      orderBy: productOrder,
    }),
  );

  return rows.map(toProduct);
}

export async function listProductPage(
  tenantId: string,
  input: ProductListInput,
): Promise<ProductListPage> {
  const window = listWindow(input.page, input.pageSize, defaultModelPageSize);
  const brand = cleanBrand(input.brand);
  const q = cleanTerm(input.q);
  const pageFilter: ModelFilter = {
    tenantId,
    type: input.type,
    platform: input.type === 'PHONE' ? input.platform : undefined,
    brand,
    q,
  };
  const matchFilter: ModelFilter = {
    tenantId,
    type: 'PHONE',
    brand: input.type === undefined || input.type === 'PHONE' ? brand : null,
    q: input.type === undefined || input.type === 'PHONE' ? q : null,
  };
  const prisma = await getPrisma();
  const [keys, total, summary, platformMatches, brands] = await Promise.all([
    pageModelKeys(prisma, pageFilter, window.page, window.pageSize),
    countModels(prisma, pageFilter),
    catalogSummary(prisma, tenantId),
    platformMatchCounts(prisma, matchFilter),
    listBrands(prisma, tenantId, input.type),
  ]);
  const items = await productsForModels(prisma, tenantId, keys);

  return {
    items,
    page: window.page,
    pageSize: window.pageSize,
    total,
    type: input.type ?? null,
    platform: input.type === 'PHONE' ? (input.platform ?? null) : null,
    brands,
    typeCounts: summary.typeCounts,
    platformCounts: summary.platformCounts,
    platformMatches,
  };
}

function phoneWhere(
  tenantId: string,
  q: string | null,
  brand: string | null,
): Record<string, unknown> {
  const where: Record<string, unknown> = {
    tenantId,
    status: 'IN_STOCK',
  };

  if (brand) {
    where.product = { brand };
  }

  if (!q) {
    return where;
  }

  const or: Record<string, unknown>[] = [
    { imei: { contains: q } },
    { product: { brand: { contains: q, mode: 'insensitive' } } },
    { product: { name: { contains: q, mode: 'insensitive' } } },
    { product: { configuration: { contains: q, mode: 'insensitive' } } },
  ];
  const digits = q.replace(/\D/g, '');

  if (digits.length >= 4 && digits !== q) {
    or.push({ imei: { contains: digits } });
  }

  where.OR = or;

  return where;
}

function balanceWhere(
  tenantId: string,
  q: string | null,
  brand: string | null,
): Record<string, unknown> {
  const product: Record<string, unknown> = {
    type: { not: 'SUBSCRIPTION' },
  };

  if (brand) {
    product.brand = brand;
  }

  if (q) {
    product.OR = [
      { brand: { contains: q, mode: 'insensitive' } },
      { name: { contains: q, mode: 'insensitive' } },
      { configuration: { contains: q, mode: 'insensitive' } },
    ];
  }

  return {
    tenantId,
    quantityRemaining: { gt: 0 },
    product,
  };
}

function toPhone(row: PhoneStockRow): PhoneStockView {
  return {
    id: row.id,
    imei: row.imei,
    unitCostCents: row.unitCostCents,
    arrivedAt: row.arrivedAt.toISOString(),
    status: row.status,
    product: row.product,
  };
}

function toBalance(row: StockBalanceRow): StockBalanceView {
  return {
    id: row.id,
    quantityReceived: row.quantityReceived,
    quantityRemaining: row.quantityRemaining,
    unitCostCents: row.unitCostCents,
    receivedAt: row.receivedAt.toISOString(),
    product: row.product,
  };
}

async function stockTotals(
  db: PrismaDb,
  tenantId: string,
): Promise<{ phonesTotal: number; balancesTotal: number }> {
  const [phonesTotal, balancesTotal] = await Promise.all([
    db.stockUnit.count({
      where: { tenantId, status: 'IN_STOCK' },
    }),
    db.stockLot.count({
      where: {
        tenantId,
        quantityRemaining: { gt: 0 },
        product: { type: { not: 'SUBSCRIPTION' } },
      },
    }),
  ]);

  return {
    phonesTotal: readCount(phonesTotal),
    balancesTotal: readCount(balancesTotal),
  };
}

async function phoneBrands(db: PrismaDb, tenantId: string): Promise<string[]> {
  const rows = asType<Array<{ brand: string }>>(
    await db.product.findMany({
      where: {
        tenantId,
        stockUnits: { some: { status: 'IN_STOCK' } },
      },
      distinct: ['brand'],
      select: { brand: true },
    }),
  );

  return rows
    .map((row) => row.brand)
    .sort((left, right) => left.localeCompare(right, 'pt-BR'));
}

async function listPhonePage(
  db: PrismaDb,
  tenantId: string,
  window: { page: number; pageSize: number },
  q: string | null,
  brand: string | null,
): Promise<StockListPage> {
  const where = phoneWhere(tenantId, q, brand);
  const [rows, total, brands, totals] = await Promise.all([
    db.stockUnit.findMany({
      where,
      orderBy: [{ arrivedAt: 'desc' }, { imei: 'asc' }],
      skip: (window.page - 1) * window.pageSize,
      take: window.pageSize,
      select: phoneSelect,
    }),
    db.stockUnit.count({ where }),
    phoneBrands(db, tenantId),
    stockTotals(db, tenantId),
  ]);

  return {
    kind: 'phones',
    items: asType<PhoneStockRow[]>(rows).map(toPhone),
    page: window.page,
    pageSize: window.pageSize,
    total: readCount(total),
    brands,
    phonesTotal: totals.phonesTotal,
    balancesTotal: totals.balancesTotal,
  };
}

async function listBalancePage(
  db: PrismaDb,
  tenantId: string,
  window: { page: number; pageSize: number },
  q: string | null,
  brand: string | null,
): Promise<StockListPage> {
  const where = balanceWhere(tenantId, q, brand);
  const [rows, total, totals] = await Promise.all([
    db.stockLot.findMany({
      where,
      orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }],
      skip: (window.page - 1) * window.pageSize,
      take: window.pageSize,
      select: balanceSelect,
    }),
    db.stockLot.count({ where }),
    stockTotals(db, tenantId),
  ]);

  return {
    kind: 'balances',
    items: asType<StockBalanceRow[]>(rows).map(toBalance),
    page: window.page,
    pageSize: window.pageSize,
    total: readCount(total),
    brands: [],
    phonesTotal: totals.phonesTotal,
    balancesTotal: totals.balancesTotal,
  };
}

export async function listStockPage(
  tenantId: string,
  input: StockListInput,
): Promise<StockListPage> {
  const window = listWindow(input.page, input.pageSize, defaultStockPageSize);
  const q = cleanTerm(input.q);
  const brand = cleanBrand(input.brand);
  const prisma = await getPrisma();

  if (input.kind === 'balances') {
    return listBalancePage(prisma, tenantId, window, q, brand);
  }

  return listPhonePage(prisma, tenantId, window, q, brand);
}
