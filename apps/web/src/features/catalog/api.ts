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

export interface InventorySnapshot {
  phones: PhoneStockItem[];
  balances: StockBalanceItem[];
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

export async function listProductsRequest(): Promise<CatalogProduct[]> {
  const { data, error } = await getApi().products.get();
  throwResponseError(error);

  if (!isRecord(data) || !Array.isArray(data.items) || !data.items.every(isProduct)) {
    throw incompleteResponse();
  }

  return data.items;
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

export async function listInventoryRequest(): Promise<InventorySnapshot> {
  const { data, error } = await getApi().inventory.get();
  throwResponseError(error);

  if (!isRecord(data) || !Array.isArray(data.phones) || !Array.isArray(data.balances)) {
    throw incompleteResponse();
  }

  const phones = data.phones.map(readPhoneStock);
  const balances = data.balances.map(readBalance);

  if (phones.some((item) => item === null) || balances.some((item) => item === null)) {
    throw incompleteResponse();
  }

  return { phones: phones.filter((item) => item !== null), balances: balances.filter((item) => item !== null) };
}

export async function createReceiptRequest(
  body: PhoneReceiptBody | QuantityReceiptBody,
): Promise<void> {
  const { error } = await getApi().inventory.receipts.post(body);
  throwResponseError(error);
}
