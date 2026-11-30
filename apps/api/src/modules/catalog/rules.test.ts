import { invalidImeiMessage } from '@myrophone/shared';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../core/errors/app-error';
import { parseProductWrite, parseReceiptInput } from './rules';

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof AppError) {
      return error.code;
    }

    throw error;
  }

  return '';
}

const phone = {
  type: 'PHONE',
  platform: 'ANDROID',
  brand: 'Samsung',
  name: 'Galaxy A17',
  configuration: '128 GB',
  salePriceCents: 129_900,
  isActive: true,
};

describe('parseProductWrite', () => {
  it('requires a platform only for phones', () => {
    expect(parseProductWrite(phone).platform).toBe('ANDROID');
    expect(
      codeOf(() =>
        parseProductWrite({
          ...phone,
          platform: undefined,
        }),
      ),
    ).toBe('PLATFORM_REQUIRED');
    expect(
      parseProductWrite({
        ...phone,
        type: 'ACCESSORY',
        platform: null,
        configuration: 'capinha silicone preta para A17',
      }).platform,
    ).toBeNull();
    expect(
      codeOf(() =>
        parseProductWrite({
          ...phone,
          type: 'ACCESSORY',
          platform: 'ANDROID',
        }),
      ),
    ).toBe('PLATFORM_NOT_ALLOWED');
  });

  it('requires a billing interval only for subscriptions', () => {
    for (const billingInterval of ['WEEKLY', 'BIWEEKLY', 'MONTHLY', 'YEARLY']) {
      expect(
        parseProductWrite({
          ...phone,
          type: 'SUBSCRIPTION',
          platform: null,
          configuration: billingInterval === 'MONTHLY' ? '' : 'Cobertura',
          billingInterval,
        }),
      ).toMatchObject({
        type: 'SUBSCRIPTION',
        platform: null,
        billingInterval,
      });
    }

    expect(
      codeOf(() =>
        parseProductWrite({
          ...phone,
          type: 'SUBSCRIPTION',
          platform: null,
          billingInterval: undefined,
        }),
      ),
    ).toBe('BILLING_INTERVAL_REQUIRED');
    expect(
      codeOf(() =>
        parseProductWrite({
          ...phone,
          billingInterval: 'MONTHLY',
        }),
      ),
    ).toBe('BILLING_INTERVAL_NOT_ALLOWED');
    expect(
      codeOf(() =>
        parseProductWrite({
          ...phone,
          type: 'SUBSCRIPTION',
          platform: 'ANDROID',
          billingInterval: 'YEARLY',
        }),
      ),
    ).toBe('PLATFORM_NOT_ALLOWED');
    expect(parseProductWrite(phone).billingInterval).toBeNull();
  });
});

describe('parseReceiptInput', () => {
  it('keeps phone units and quantity receipts apart', () => {
    const phones = parseReceiptInput('PHONE', {
      receivedAt: '2026-11-30',
      quantity: undefined,
      unitCostCents: undefined,
      units: [
        { imei: '356938035643809', unitCostCents: 80_000 },
        { imei: '490154203237518', unitCostCents: 80_000 },
      ],
    });
    const cases = parseReceiptInput('ACCESSORY', {
      receivedAt: '2026-11-30',
      quantity: 4,
      unitCostCents: 1_200,
      units: undefined,
    });

    expect(phones.kind).toBe('phone');
    expect(phones.kind === 'phone' ? phones.units : []).toHaveLength(2);
    expect(cases).toMatchObject({
      kind: 'quantity',
      quantity: 4,
      unitCostCents: 1_200,
    });
    expect(
      codeOf(() =>
        parseReceiptInput('PHONE', {
          receivedAt: '2026-11-30',
          quantity: undefined,
          unitCostCents: undefined,
          units: [
            { imei: '356938035643809', unitCostCents: 80_000 },
            { imei: '356938035643809', unitCostCents: 80_000 },
          ],
        }),
      ),
    ).toBe('IMEI_DUPLICATE');
    expect(
      codeOf(() =>
        parseReceiptInput('PHONE', {
          receivedAt: '2026-11-30',
          quantity: undefined,
          unitCostCents: undefined,
          units: [{ imei: '123', unitCostCents: 1 }],
        }),
      ),
    ).toBe('IMEI_INVALID');
    expect(() =>
      parseReceiptInput('PHONE', {
        receivedAt: '2026-11-30',
        quantity: undefined,
        unitCostCents: undefined,
        units: [{ imei: '356938035643808', unitCostCents: 1 }],
      }),
    ).toThrow(invalidImeiMessage);
    expect(
      codeOf(() =>
        parseReceiptInput('ACCESSORY', {
          receivedAt: '2026-11-30',
          quantity: undefined,
          unitCostCents: undefined,
          units: [{ imei: '356938035643809', unitCostCents: 1 }],
        }),
      ),
    ).toBe('RECEIPT_MISMATCH');
    expect(
      codeOf(() =>
        parseReceiptInput('SUBSCRIPTION', {
          receivedAt: '2026-11-30',
          quantity: 1,
          unitCostCents: 1_000,
          units: undefined,
        }),
      ),
    ).toBe('SUBSCRIPTION_NOT_STOCKED');
  });
});
