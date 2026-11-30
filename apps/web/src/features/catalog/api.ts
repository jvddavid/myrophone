import { isImei } from '@myrophone/shared';
import { getApi } from '../../api/client';
import {
  type BillingInterval,
  type PhonePlatform,
  type ProductType,
  billingIntervals,
  productTypes,
} from './labels';
import { catalogErrorMessage } from './messages';

export class CatalogRequestError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'CatalogRequestError';
    this.code = code;
  }
}

export const emptyProductList: CatalogProduct[] = [];

export interface CatalogProduct {
  id: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
}

export interface ProductWriteBody {
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
}

export interface PhoneStockItem {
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

export interface StockBalanceItem {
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

export interface ProductListPage {
  items: CatalogProduct[];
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

export interface PhoneInventoryPage {
  kind: 'phones';
  items: PhoneStockItem[];
  page: number;
  pageSize: number;
  total: number;
  brands: string[];
  phonesTotal: number;
  balancesTotal: number;
}

export interface BalanceInventoryPage {
  kind: 'balances';
  items: StockBalanceItem[];
  page: number;
  pageSize: number;
  total: number;
  brands: string[];
  phonesTotal: number;
  balancesTotal: number;
}

export type InventoryPage = PhoneInventoryPage | BalanceInventoryPage;

export interface ProductListParams {
  page?: number;
  pageSize?: number;
  type?: ProductType;
  platform?: PhonePlatform | null;
  q?: string;
  brand?: string;
  signal?: AbortSignal;
}

export interface InventoryListParams {
  kind: 'phones' | 'balances';
  page?: number;
  pageSize?: number;
  q?: string;
  brand?: string;
  signal?: AbortSignal;
}

export interface PhoneReceiptBody {
  productId: string;
  receivedAt: string;
  units: Array<{ imei: string; unitCostCents: number }>;
}

export interface QuantityReceiptBody {
  productId: string;
  receivedAt: string;
  quantity: number;
  unitCostCents: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isProductType(value: unknown): value is ProductType {
  return (
    typeof value === 'string' &&
    productTypes.some((type) => type === value)
  );
}

function isPlatform(value: unknown): value is PhonePlatform {
  return value === 'ANDROID' || value === 'IPHONE';
}

function isBillingInterval(value: unknown): value is BillingInterval {
  return billingIntervals.some((interval) => interval === value);
}

function isProduct(value: unknown): value is CatalogProduct {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isProductType(value.type) &&
    (value.platform === null || isPlatform(value.platform)) &&
    (value.billingInterval === null || isBillingInterval(value.billingInterval)) &&
    typeof value.brand === 'string' &&
    typeof value.name === 'string' &&
    typeof value.configuration === 'string' &&
    typeof value.salePriceCents === 'number' &&
    typeof value.isActive === 'boolean'
  );
}

function timestampIso(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }

  return null;
}

function readPhoneStock(value: unknown): PhoneStockItem | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.imei !== 'string' ||
    !isImei(value.imei) ||
    typeof value.unitCostCents !== 'number' ||
    (value.status !== 'IN_STOCK' && value.status !== 'SOLD') ||
    !isRecord(value.product) ||
    typeof value.product.id !== 'string' ||
    typeof value.product.brand !== 'string' ||
    typeof value.product.name !== 'string' ||
    typeof value.product.configuration !== 'string' ||
    (value.product.platform !== null && !isPlatform(value.product.platform)) ||
    typeof value.product.salePriceCents !== 'number'
  ) {
    return null;
  }

  const arrivedAt = timestampIso(value.arrivedAt);

  if (!arrivedAt) {
    return null;
  }

  return {
    id: value.id,
    imei: value.imei,
    unitCostCents: value.unitCostCents,
    arrivedAt,
    status: value.status,
    product: {
      id: value.product.id,
      brand: value.product.brand,
      name: value.product.name,
      configuration: value.product.configuration,
      platform: value.product.platform,
      salePriceCents: value.product.salePriceCents,
    },
  };
}

function readBalance(value: unknown): StockBalanceItem | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.quantityReceived !== 'number' ||
    typeof value.quantityRemaining !== 'number' ||
    typeof value.unitCostCents !== 'number' ||
    !isRecord(value.product) ||
    typeof value.product.id !== 'string' ||
    !isProductType(value.product.type) ||
    typeof value.product.brand !== 'string' ||
    typeof value.product.name !== 'string' ||
    typeof value.product.configuration !== 'string' ||
    typeof value.product.salePriceCents !== 'number'
  ) {
    return null;
  }

  const receivedAt = timestampIso(value.receivedAt);

  if (!receivedAt) {
    return null;
  }

  return {
    id: value.id,
    quantityReceived: value.quantityReceived,
    quantityRemaining: value.quantityRemaining,
    unitCostCents: value.unitCostCents,
    receivedAt,
    product: {
      id: value.product.id,
      type: value.product.type,
      brand: value.product.brand,
      name: value.product.name,
      configuration: value.product.configuration,
      salePriceCents: value.product.salePriceCents,
    },
  };
}

function errorCode(error: unknown): string {
  if (!isRecord(error) || !isRecord(error.value)) {
    return 'UNKNOWN';
  }

  return typeof error.value.error === 'string' ? error.value.error : 'UNKNOWN';
}

function throwResponseError(error: unknown): void {
  if (!error) {
    return;
  }

  const code = errorCode(error);
  throw new CatalogRequestError(code, catalogErrorMessage(code));
}

function incompleteResponse(): CatalogRequestError {
  return new CatalogRequestError(
    'INVALID_RESPONSE',
    'A resposta da API veio incompleta.',
  );
}

export function catalogFailureText(error: unknown): string {
  if (error instanceof CatalogRequestError) {
    return error.message;
  }

  return catalogErrorMessage(errorCode(error));
}

function readCountRecord<T extends string>(
  value: unknown,
  keys: readonly T[],
): Record<T, number> | null {
  if (!isRecord(value)) {
    return null;
  }

  const counts = {} as Record<T, number>;

  for (const key of keys) {
    const count = value[key];

    if (typeof count !== 'number') {
      return null;
    }

    counts[key] = count;
  }

  return counts;
}

function optionalType(value: unknown): ProductType | null | undefined {
  if (value === null) {
    return null;
  }

  return isProductType(value) ? value : undefined;
}

function optionalPlatform(value: unknown): PhonePlatform | null | undefined {
  if (value === null) {
    return null;
  }

  return isPlatform(value) ? value : undefined;
}

function pageQuery(input: {
  page?: number;
  pageSize?: number;
  q?: string;
  brand?: string;
}): Record<string, string> {
  const query: Record<string, string> = {
    page: String(input.page ?? 1),
    pageSize: String(input.pageSize ?? 20),
  };
  const q = input.q?.trim();
  const brand = input.brand?.trim();

  if (q) {
    query.q = q;
  }

  if (brand) {
    query.brand = brand;
  }

  return query;
}

function requestOptions(signal?: AbortSignal): { fetch?: { signal: AbortSignal } } {
  if (!signal) {
    return {};
  }

  return { fetch: { signal } };
}

function readProductPage(data: unknown): ProductListPage | null {
  if (
    !isRecord(data) ||
    !Array.isArray(data.items) ||
    !data.items.every(isProduct) ||
    typeof data.page !== 'number' ||
    typeof data.pageSize !== 'number' ||
    typeof data.total !== 'number' ||
    !Array.isArray(data.brands) ||
    !data.brands.every((brand) => typeof brand === 'string')
  ) {
    return null;
  }

  const type = optionalType(data.type);
  const platform = optionalPlatform(data.platform);
  const typeCounts = readCountRecord(data.typeCounts, productTypes);
  const platformCounts = readCountRecord(data.platformCounts, [
    'ANDROID',
    'IPHONE',
  ] as const);
  const platformMatches = readCountRecord(data.platformMatches, [
    'ANDROID',
    'IPHONE',
  ] as const);

  if (
    type === undefined ||
    platform === undefined ||
    !typeCounts ||
    !platformCounts ||
    !platformMatches
  ) {
    return null;
  }

  return {
    items: data.items,
    page: data.page,
    pageSize: data.pageSize,
    total: data.total,
    type,
    platform,
    brands: data.brands,
    typeCounts,
    platformCounts,
    platformMatches,
  };
}

export async function listProductPageRequest(
  input: ProductListParams = {},
): Promise<ProductListPage> {
  const query = pageQuery(input);

  if (input.type) {
    query.type = input.type;
  }

  if (input.platform) {
    query.platform = input.platform;
  }

  const { data, error } = await getApi().products.get({
    query,
    ...requestOptions(input.signal),
  });
  throwResponseError(error);

  const page = readProductPage(data);

  if (!page) {
    throw incompleteResponse();
  }

  return page;
}

export async function listReceivableProductsRequest(
  signal?: AbortSignal,
): Promise<CatalogProduct[]> {
  const pageSize = 50;
  const first = await listProductPageRequest({ page: 1, pageSize, signal });

  if (first.total <= pageSize) {
    return first.items;
  }

  const pageCount = Math.ceil(first.total / pageSize);
  const rest = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      listProductPageRequest({ page: index + 2, pageSize, signal }),
    ),
  );

  return rest.reduce(
    (items, page) => items.concat(page.items),
    [...first.items],
  );
}

export async function createProductRequest(
  body: ProductWriteBody,
): Promise<CatalogProduct> {
  const { data, error } = await getApi().products.post(body);
  throwResponseError(error);

  if (!isProduct(data)) {
    throw incompleteResponse();
  }

  return data;
}

export async function updateProductRequest(
  productId: string,
  body: ProductWriteBody,
): Promise<CatalogProduct> {
  const { data, error } = await getApi().products({ productId }).patch(body);
  throwResponseError(error);

  if (!isProduct(data)) {
    throw incompleteResponse();
  }

  return data;
}

function readInventoryPage(data: unknown): InventoryPage | null {
  if (
    !isRecord(data) ||
    (data.kind !== 'phones' && data.kind !== 'balances') ||
    !Array.isArray(data.items) ||
    typeof data.page !== 'number' ||
    typeof data.pageSize !== 'number' ||
    typeof data.total !== 'number' ||
    typeof data.phonesTotal !== 'number' ||
    typeof data.balancesTotal !== 'number' ||
    !Array.isArray(data.brands) ||
    !data.brands.every((brand) => typeof brand === 'string')
  ) {
    return null;
  }

  const meta = {
    page: data.page,
    pageSize: data.pageSize,
    total: data.total,
    brands: data.brands,
    phonesTotal: data.phonesTotal,
    balancesTotal: data.balancesTotal,
  };

  if (data.kind === 'phones') {
    const items = data.items.flatMap((item) => {
      const phone = readPhoneStock(item);

      return phone ? [phone] : [];
    });

    if (items.length !== data.items.length) {
      return null;
    }

    return { kind: 'phones', items, ...meta };
  }

  const items = data.items.flatMap((item) => {
    const balance = readBalance(item);

    return balance ? [balance] : [];
  });

  if (items.length !== data.items.length) {
    return null;
  }

  return { kind: 'balances', items, ...meta };
}

export async function listInventoryPageRequest(
  input: InventoryListParams,
): Promise<InventoryPage> {
  const { data, error } = await getApi().inventory.get({
    query: {
      ...pageQuery(input),
      kind: input.kind,
    },
    ...requestOptions(input.signal),
  });
  throwResponseError(error);

  const page = readInventoryPage(data);

  if (!page || page.kind !== input.kind) {
    throw incompleteResponse();
  }

  return page;
}

export async function createReceiptRequest(
  body: PhoneReceiptBody | QuantityReceiptBody,
): Promise<void> {
  const { error } = await getApi().inventory.receipts.post(body);
  throwResponseError(error);
}
