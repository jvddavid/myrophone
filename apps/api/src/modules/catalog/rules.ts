import { invalidImeiMessage, isImei } from '@myrophone/shared';
import { AppError } from '../../core/errors/app-error';

export const productTypes = [
  'PHONE',
  'ACCESSORY',
  'PART',
  'SUBSCRIPTION',
  'OTHER',
] as const;
export type ProductType = (typeof productTypes)[number];

export const phonePlatforms = ['ANDROID', 'IPHONE'] as const;
export type PhonePlatform = (typeof phonePlatforms)[number];

export const billingIntervals = [
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'YEARLY',
] as const;
export type BillingInterval = (typeof billingIntervals)[number];

const maxMoneyCents = 2_000_000_000;
const maxQuantity = 100_000;
const maxUnits = 200;
const maxBrand = 80;
const maxName = 120;
const maxConfiguration = 240;

export interface ProductWrite {
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
}

export interface PhoneUnitInput {
  imei: string;
  unitCostCents: number;
}

export interface PhoneReceiptInput {
  kind: 'phone';
  receivedAt: Date;
  units: PhoneUnitInput[];
}

export interface QuantityReceiptInput {
  kind: 'quantity';
  receivedAt: Date;
  quantity: number;
  unitCostCents: number;
}

export type ReceiptInput = PhoneReceiptInput | QuantityReceiptInput;

function fail(
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): never {
  throw new AppError({ statusCode, code, message, details });
}

function isProductType(value: unknown): value is ProductType {
  return (
    typeof value === 'string' && productTypes.includes(value as ProductType)
  );
}

function isPlatform(value: unknown): value is PhonePlatform {
  return (
    typeof value === 'string' && phonePlatforms.includes(value as PhonePlatform)
  );
}

function isBillingInterval(value: unknown): value is BillingInterval {
  return (
    typeof value === 'string' &&
    billingIntervals.includes(value as BillingInterval)
  );
}

function readPlatform(
  type: ProductType,
  platform: unknown,
): PhonePlatform | null {
  if (type === 'PHONE') {
    if (!isPlatform(platform)) {
      fail(
        422,
        'PLATFORM_REQUIRED',
        'A phone needs a platform, ANDROID or IPHONE.',
      );
    }

    return platform;
  }

  if (platform !== undefined && platform !== null) {
    fail(422, 'PLATFORM_NOT_ALLOWED', 'Only phones have a platform.');
  }

  return null;
}

function readBillingInterval(
  type: ProductType,
  billingInterval: unknown,
): BillingInterval | null {
  if (type === 'SUBSCRIPTION') {
    if (!isBillingInterval(billingInterval)) {
      fail(
        422,
        'BILLING_INTERVAL_REQUIRED',
        'A subscription needs a billing interval: WEEKLY, BIWEEKLY, MONTHLY or YEARLY.',
      );
    }

    return billingInterval;
  }

  if (billingInterval !== undefined && billingInterval !== null) {
    fail(
      422,
      'BILLING_INTERVAL_NOT_ALLOWED',
      'Only subscriptions have a billing interval.',
    );
  }

  return null;
}

function readConfiguration(type: ProductType, value: unknown): string {
  if (type === 'SUBSCRIPTION' && (value === undefined || value === null)) {
    return '';
  }

  if (typeof value !== 'string') {
    fail(422, 'VALIDATION_ERROR', 'Configuration is required.');
  }

  const trimmed = value.trim();

  if (trimmed.length > maxConfiguration) {
    fail(422, 'VALIDATION_ERROR', 'Configuration is required.');
  }

  if (trimmed.length === 0 && type !== 'SUBSCRIPTION') {
    fail(422, 'VALIDATION_ERROR', 'Configuration is required.');
  }

  return trimmed;
}

function readText(value: unknown, label: string, max: number): string {
  if (typeof value !== 'string') {
    fail(422, 'VALIDATION_ERROR', `${label} is required.`);
  }

  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > max) {
    fail(422, 'VALIDATION_ERROR', `${label} is required.`);
  }

  return trimmed;
}

function readCents(value: unknown, label: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > maxMoneyCents
  ) {
    fail(
      422,
      'VALIDATION_ERROR',
      `${label} must be a non-negative amount in cents.`,
    );
  }

  return value;
}

function readActive(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }

  if (typeof value !== 'boolean') {
    fail(422, 'VALIDATION_ERROR', 'Active must be true or false.');
  }

  return value;
}

export function parseProductWrite(input: {
  type: unknown;
  platform: unknown;
  billingInterval?: unknown;
  brand: unknown;
  name: unknown;
  configuration: unknown;
  salePriceCents: unknown;
  isActive: unknown;
}): ProductWrite {
  if (!isProductType(input.type)) {
    fail(422, 'VALIDATION_ERROR', 'Product type is invalid.');
  }

  return {
    type: input.type,
    platform: readPlatform(input.type, input.platform),
    billingInterval: readBillingInterval(input.type, input.billingInterval),
    brand: readText(input.brand, 'Brand', maxBrand),
    name: readText(input.name, 'Name', maxName),
    configuration: readConfiguration(input.type, input.configuration),
    salePriceCents: readCents(input.salePriceCents, 'Sale price'),
    isActive: readActive(input.isActive),
  };
}

function readQuantity(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > maxQuantity
  ) {
    fail(422, 'VALIDATION_ERROR', 'Quantity must be a positive integer.');
  }

  return value;
}

function readUnits(value: unknown): PhoneUnitInput[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxUnits) {
    fail(422, 'RECEIPT_MISMATCH', 'A phone receipt needs at least one IMEI.');
  }

  const units: PhoneUnitInput[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (!item || typeof item !== 'object') {
      fail(
        422,
        'VALIDATION_ERROR',
        'Each phone unit needs an IMEI and a unit cost.',
      );
    }

    const record = item as { imei?: unknown; unitCostCents?: unknown };

    if (typeof record.imei !== 'string' || !isImei(record.imei)) {
      fail(422, 'IMEI_INVALID', invalidImeiMessage, {
        imei: typeof record.imei === 'string' ? record.imei : null,
      });
    }

    if (seen.has(record.imei)) {
      fail(409, 'IMEI_DUPLICATE', 'The same IMEI was informed twice.', {
        imei: record.imei,
      });
    }

    seen.add(record.imei);
    units.push({
      imei: record.imei,
      unitCostCents: readCents(record.unitCostCents, 'Unit cost'),
    });
  }

  return units;
}

const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseReceivedAt(value: unknown): Date {
  if (typeof value !== 'string') {
    fail(422, 'INVALID_RECEIVED_AT', 'Received date is invalid.');
  }

  const trimmed = value.trim();
  const match = dateOnly.exec(trimmed);

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      fail(422, 'INVALID_RECEIVED_AT', 'Received date is invalid.');
    }

    return date;
  }

  const parsed = new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    fail(422, 'INVALID_RECEIVED_AT', 'Received date is invalid.');
  }

  return parsed;
}

export function parseReceiptInput(
  productType: ProductType,
  input: {
    receivedAt: unknown;
    quantity: unknown;
    unitCostCents: unknown;
    units: unknown;
  },
): ReceiptInput {
  if (productType === 'SUBSCRIPTION') {
    fail(
      422,
      'SUBSCRIPTION_NOT_STOCKED',
      'A subscription is not received into stock.',
    );
  }

  const receivedAt = parseReceivedAt(input.receivedAt);

  if (productType === 'PHONE') {
    if (input.quantity !== undefined) {
      fail(
        422,
        'RECEIPT_MISMATCH',
        'A phone receipt takes IMEI units, not a quantity.',
      );
    }

    return {
      kind: 'phone',
      receivedAt,
      units: readUnits(input.units),
    };
  }

  if (input.units !== undefined) {
    fail(422, 'RECEIPT_MISMATCH', 'Only phones are received one by one.');
  }

  if (input.quantity === undefined || input.unitCostCents === undefined) {
    fail(
      422,
      'RECEIPT_MISMATCH',
      'This product is received by quantity and unit cost.',
    );
  }

  return {
    kind: 'quantity',
    receivedAt,
    quantity: readQuantity(input.quantity),
    unitCostCents: readCents(input.unitCostCents, 'Unit cost'),
  };
}
