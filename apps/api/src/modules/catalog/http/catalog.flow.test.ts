import { afterAll, describe, expect, it } from 'vitest';
import {
  cleanupAuthTests,
  getAuth,
  patchAuth,
  postAuth,
} from '../../auth/http/auth-flow-client';

const password = 'senha-forte';

afterAll(async () => {
  await cleanupAuthTests();
});

async function registerOwner(label: string): Promise<{
  accessToken: string;
  tenantId: string;
}> {
  const email = `${label}-${crypto.randomUUID()}@auth-test.local`;
  const registered = await postAuth('/auth/register', {
    name: 'Dona Teste',
    phone: '11987654321',
    email,
    password,
  });
  expect(registered.status).toBe(201);
  const registeredTokens = registered.body.tokens as {
    accessToken: string;
    refreshToken: string;
  };
  const created = await postAuth(
    '/auth/companies',
    {
      name: `Auth Test ${label}`,
      description: 'Loja de teste',
      refreshToken: registeredTokens.refreshToken,
    },
    registeredTokens.accessToken,
  );
  expect(created.status).toBe(200);

  return {
    accessToken: (created.body.tokens as { accessToken: string }).accessToken,
    tenantId: (created.body.tenant as { id: string }).id,
  };
}

describe('catalog and inventory', () => {
  it('keeps sale price on the product and cost on each receipt, isolated by company', async () => {
    const shop = await registerOwner('catalog-a');
    const other = await registerOwner('catalog-b');

    const missingPlatform = await postAuth(
      '/products',
      {
        type: 'PHONE',
        brand: 'Samsung',
        name: 'Galaxy A17',
        configuration: '128 GB',
        salePriceCents: 129_900,
      },
      shop.accessToken,
    );
    const phone = await postAuth(
      '/products',
      {
        type: 'PHONE',
        platform: 'ANDROID',
        brand: 'Samsung',
        name: 'Galaxy A17',
        configuration: '128 GB',
        salePriceCents: 129_900,
      },
      shop.accessToken,
    );
    const accessory = await postAuth(
      '/products',
      {
        type: 'ACCESSORY',
        brand: 'Genérica',
        name: 'Capinha',
        configuration: 'capinha silicone preta para A17',
        salePriceCents: 2_990,
      },
      shop.accessToken,
    );

    expect(missingPlatform.status).toBe(422);
    expect(missingPlatform.body.error).toBe('PLATFORM_REQUIRED');
    expect(phone.status).toBe(201);
    expect(phone.body).toMatchObject({
      type: 'PHONE',
      platform: 'ANDROID',
      billingInterval: null,
      salePriceCents: 129_900,
      isActive: true,
    });
    expect(accessory.status).toBe(201);
    expect(accessory.body).toMatchObject({
      type: 'ACCESSORY',
      platform: null,
      billingInterval: null,
      salePriceCents: 2_990,
    });

    const phoneId = phone.body.id as string;
    const accessoryId = accessory.body.id as string;
    const received = await postAuth(
      '/inventory/receipts',
      {
        productId: phoneId,
        receivedAt: '2026-11-30',
        units: [
          { imei: '356938035643809', unitCostCents: 80_000 },
          { imei: '490154203237518', unitCostCents: 80_000 },
        ],
      },
      shop.accessToken,
    );
    const duplicate = await postAuth(
      '/inventory/receipts',
      {
        productId: phoneId,
        receivedAt: '2026-11-30',
        units: [{ imei: '356938035643809', unitCostCents: 70_000 }],
      },
      shop.accessToken,
    );
    const cases = await postAuth(
      '/inventory/receipts',
      {
        productId: accessoryId,
        receivedAt: '2026-11-30',
        quantity: 4,
        unitCostCents: 1_200,
      },
      shop.accessToken,
    );
    const phones = await getAuth('/inventory?kind=phones', shop.accessToken);
    const balances = await getAuth(
      '/inventory?kind=balances',
      shop.accessToken,
    );
    const leakedReceipt = await postAuth(
      '/inventory/receipts',
      {
        productId: phoneId,
        receivedAt: '2026-11-30',
        units: [{ imei: '123456789012347', unitCostCents: 1 }],
      },
      other.accessToken,
    );
    const leakedProduct = await getAuth(
      `/products/${phoneId}`,
      other.accessToken,
    );
    const otherPhones = await getAuth(
      '/inventory?kind=phones',
      other.accessToken,
    );
    const otherBalances = await getAuth(
      '/inventory?kind=balances',
      other.accessToken,
    );
    const otherCatalog = await getAuth('/products', other.accessToken);
    const deactivated = await patchAuth(
      `/products/${phoneId}`,
      { isActive: false },
      shop.accessToken,
    );
    const blocked = await postAuth(
      '/inventory/receipts',
      {
        productId: phoneId,
        receivedAt: '2026-11-30',
        units: [{ imei: '123456789012347', unitCostCents: 1 }],
      },
      shop.accessToken,
    );

    expect(received.status).toBe(201);
    expect(received.body).toMatchObject({ kind: 'phone', unitCount: 2 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toBe('IMEI_ALREADY_REGISTERED');
    expect(cases.status).toBe(201);
    expect(cases.body).toMatchObject({
      kind: 'quantity',
      quantity: 4,
      unitCostCents: 1_200,
    });
    expect(phones.status).toBe(200);
    expect(phones.body.page).toBe(1);
    expect(phones.body.pageSize).toBe(20);
    expect(phones.body.total).toBe(2);
    expect(phones.body.phonesTotal).toBe(2);
    expect(phones.body.balancesTotal).toBe(1);
    expect(phones.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          imei: '356938035643809',
          unitCostCents: 80_000,
          status: 'IN_STOCK',
          product: expect.objectContaining({
            id: phoneId,
            salePriceCents: 129_900,
          }),
        }),
        expect.objectContaining({
          imei: '490154203237518',
          unitCostCents: 80_000,
          product: expect.objectContaining({ id: phoneId }),
        }),
      ]),
    );
    expect(balances.status).toBe(200);
    expect(balances.body.items).toEqual([
      expect.objectContaining({
        quantityReceived: 4,
        quantityRemaining: 4,
        unitCostCents: 1_200,
        product: expect.objectContaining({
          id: accessoryId,
          type: 'ACCESSORY',
        }),
      }),
    ]);
    expect(JSON.stringify(phones.body.items)).not.toContain(
      'quantityRemaining',
    );
    expect(JSON.stringify(balances.body.items)).not.toContain(
      '356938035643809',
    );
    expect(leakedReceipt.status).toBe(404);
    expect(leakedReceipt.body.error).toBe('PRODUCT_NOT_FOUND');
    expect(leakedProduct.status).toBe(404);
    expect(otherPhones.body).toMatchObject({ items: [], total: 0 });
    expect(otherBalances.body).toMatchObject({ items: [], total: 0 });
    expect(otherCatalog.body).toMatchObject({ items: [], total: 0 });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body).toMatchObject({ id: phoneId, isActive: false });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error).toBe('PRODUCT_INACTIVE');
    expect(shop.tenantId).not.toBe(other.tenantId);
  });

  it('keeps a subscription on the catalog and out of stock, isolated by company', async () => {
    const shop = await registerOwner('catalog-sub');
    const other = await registerOwner('catalog-sub-b');
    const intervals = [
      ['WEEKLY', 990],
      ['BIWEEKLY', 1_490],
      ['MONTHLY', 3_990],
      ['YEARLY', 14_900],
    ] as const;
    let monthlyId = '';

    for (const [billingInterval, salePriceCents] of intervals) {
      const response = await postAuth(
        '/products',
        {
          type: 'SUBSCRIPTION',
          brand: 'MyroPhone',
          name: `Plano ${billingInterval}`,
          configuration:
            billingInterval === 'MONTHLY' ? '' : 'Cobertura de teste',
          salePriceCents,
          billingInterval,
        },
        shop.accessToken,
      );

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        type: 'SUBSCRIPTION',
        platform: null,
        billingInterval,
        salePriceCents,
      });

      if (billingInterval === 'MONTHLY') {
        monthlyId = response.body.id as string;
      }
    }

    const missingInterval = await postAuth(
      '/products',
      {
        type: 'SUBSCRIPTION',
        brand: 'MyroPhone',
        name: 'Sem forma',
        configuration: 'Cobertura',
        salePriceCents: 1_000,
      },
      shop.accessToken,
    );
    const phoneInterval = await postAuth(
      '/products',
      {
        type: 'PHONE',
        platform: 'ANDROID',
        brand: 'Samsung',
        name: 'Galaxy A17',
        configuration: '128 GB',
        salePriceCents: 129_900,
        billingInterval: 'MONTHLY',
      },
      shop.accessToken,
    );
    const subscriptionPlatform = await postAuth(
      '/products',
      {
        type: 'SUBSCRIPTION',
        platform: 'ANDROID',
        brand: 'MyroPhone',
        name: 'Com plataforma',
        configuration: 'Cobertura',
        salePriceCents: 1_000,
        billingInterval: 'YEARLY',
      },
      shop.accessToken,
    );
    expect(monthlyId).not.toBe('');
    const receipt = await postAuth(
      '/inventory/receipts',
      {
        productId: monthlyId,
        receivedAt: '2026-11-30',
        quantity: 1,
        unitCostCents: 1_000,
      },
      shop.accessToken,
    );
    const leaked = await getAuth(`/products/${monthlyId}`, other.accessToken);
    const leakedReceipt = await postAuth(
      '/inventory/receipts',
      {
        productId: monthlyId,
        receivedAt: '2026-11-30',
        quantity: 1,
        unitCostCents: 1_000,
      },
      other.accessToken,
    );
    const phones = await getAuth('/inventory?kind=phones', shop.accessToken);
    const balances = await getAuth(
      '/inventory?kind=balances',
      shop.accessToken,
    );
    const otherCatalog = await getAuth('/products', other.accessToken);

    expect(missingInterval.status).toBe(422);
    expect(missingInterval.body.error).toBe('BILLING_INTERVAL_REQUIRED');
    expect(phoneInterval.status).toBe(422);
    expect(phoneInterval.body.error).toBe('BILLING_INTERVAL_NOT_ALLOWED');
    expect(subscriptionPlatform.status).toBe(422);
    expect(subscriptionPlatform.body.error).toBe('PLATFORM_NOT_ALLOWED');
    expect(receipt.status).toBe(422);
    expect(receipt.body.error).toBe('SUBSCRIPTION_NOT_STOCKED');
    expect(leaked.status).toBe(404);
    expect(leaked.body.error).toBe('PRODUCT_NOT_FOUND');
    expect(leakedReceipt.status).toBe(404);
    expect(phones.body).toMatchObject({
      kind: 'phones',
      items: [],
      total: 0,
      phonesTotal: 0,
      balancesTotal: 0,
    });
    expect(balances.body).toMatchObject({
      kind: 'balances',
      items: [],
      total: 0,
    });
    expect(otherCatalog.body).toMatchObject({ items: [], total: 0 });
    expect(shop.tenantId).not.toBe(other.tenantId);
  });
});

function itemIds(body: Record<string, unknown>): string[] {
  if (!Array.isArray(body.items)) {
    return [];
  }

  return body.items.flatMap((item) => {
    if (!item || typeof item !== 'object' || !('id' in item)) {
      return [];
    }

    return typeof item.id === 'string' ? [item.id] : [];
  });
}

function itemNames(body: Record<string, unknown>): string[] {
  if (!Array.isArray(body.items)) {
    return [];
  }

  return body.items.flatMap((item) => {
    if (!item || typeof item !== 'object' || !('name' in item)) {
      return [];
    }

    return typeof item.name === 'string' ? [item.name] : [];
  });
}

describe('catalog and inventory pagination', () => {
  it('pages models without repeating them, and keeps other companies out', async () => {
    const shop = await registerOwner('catalog-page');
    const other = await registerOwner('catalog-page-b');
    const variations = [
      ['Alpha', '128 GB, preto'],
      ['Alpha', '256 GB, preto'],
      ['Beta', '64 GB, azul'],
    ] as const;

    for (const [name, configuration] of variations) {
      const created = await postAuth(
        '/products',
        {
          type: 'PHONE',
          platform: 'ANDROID',
          brand: 'Motorola',
          name,
          configuration,
          salePriceCents: 100_000,
        },
        shop.accessToken,
      );
      expect(created.status).toBe(201);
    }

    const pageOne = await getAuth(
      '/products?type=PHONE&platform=ANDROID&page=1&pageSize=1',
      shop.accessToken,
    );
    const pageTwo = await getAuth(
      '/products?type=PHONE&platform=ANDROID&page=2&pageSize=1',
      shop.accessToken,
    );
    const byStorage = await getAuth(
      '/products?type=PHONE&platform=ANDROID&q=256',
      shop.accessToken,
    );
    const byBrand = await getAuth(
      '/products?type=PHONE&platform=ANDROID&brand=Samsung',
      shop.accessToken,
    );
    const defaults = await getAuth(
      '/products?type=PHONE&platform=ANDROID',
      shop.accessToken,
    );
    const leaked = await getAuth(
      '/products?type=PHONE&platform=ANDROID&q=Alpha',
      other.accessToken,
    );
    const tooBig = await getAuth('/products?pageSize=51', shop.accessToken);
    const pageOneIds = itemIds(pageOne.body);
    const pageTwoIds = itemIds(pageTwo.body);

    expect(pageOne.status).toBe(200);
    expect(pageOne.body).toMatchObject({ page: 1, pageSize: 1, total: 2 });
    expect(pageOneIds).toHaveLength(2);
    expect(itemNames(pageOne.body)).toEqual(['Alpha', 'Alpha']);
    expect(pageTwo.body).toMatchObject({ page: 2, pageSize: 1, total: 2 });
    expect(itemNames(pageTwo.body)).toEqual(['Beta']);
    expect(pageTwoIds.some((id) => pageOneIds.includes(id))).toBe(false);
    expect(byStorage.body.total).toBe(1);
    expect(itemNames(byStorage.body).sort()).toEqual(['Alpha', 'Alpha']);
    expect(byBrand.body).toMatchObject({ total: 0, items: [] });
    expect(defaults.body).toMatchObject({ page: 1, pageSize: 9, total: 2 });
    expect(leaked.body).toMatchObject({ items: [], total: 0 });
    expect(tooBig.status).toBe(422);
    expect(shop.tenantId).not.toBe(other.tenantId);
  });

  it('pages phones in the database and does not return the other stock tab', async () => {
    const shop = await registerOwner('stock-page');
    const other = await registerOwner('stock-page-b');
    const motorola = await postAuth(
      '/products',
      {
        type: 'PHONE',
        platform: 'ANDROID',
        brand: 'Motorola',
        name: 'Moto One',
        configuration: '128 GB',
        salePriceCents: 100_000,
      },
      shop.accessToken,
    );
    const samsung = await postAuth(
      '/products',
      {
        type: 'PHONE',
        platform: 'ANDROID',
        brand: 'Samsung',
        name: 'Galaxy Test',
        configuration: '128 GB',
        salePriceCents: 120_000,
      },
      shop.accessToken,
    );
    const accessory = await postAuth(
      '/products',
      {
        type: 'ACCESSORY',
        brand: 'Genérica',
        name: 'Capinha',
        configuration: 'silicone',
        salePriceCents: 2_000,
      },
      shop.accessToken,
    );

    expect(motorola.status).toBe(201);
    expect(samsung.status).toBe(201);
    expect(accessory.status).toBe(201);

    const oldest = '990000000000010';
    const middle = '990000000000051';
    const newest = '990000000000069';
    const firstReceipt = await postAuth(
      '/inventory/receipts',
      {
        productId: motorola.body.id,
        receivedAt: '2026-10-01',
        units: [{ imei: oldest, unitCostCents: 50_000 }],
      },
      shop.accessToken,
    );
    const secondReceipt = await postAuth(
      '/inventory/receipts',
      {
        productId: motorola.body.id,
        receivedAt: '2026-10-15',
        units: [{ imei: middle, unitCostCents: 55_000 }],
      },
      shop.accessToken,
    );
    const thirdReceipt = await postAuth(
      '/inventory/receipts',
      {
        productId: samsung.body.id,
        receivedAt: '2026-11-20',
        units: [{ imei: newest, unitCostCents: 70_000 }],
      },
      shop.accessToken,
    );
    const lot = await postAuth(
      '/inventory/receipts',
      {
        productId: accessory.body.id,
        receivedAt: '2026-11-20',
        quantity: 3,
        unitCostCents: 500,
      },
      shop.accessToken,
    );

    expect(firstReceipt.status).toBe(201);
    expect(secondReceipt.status).toBe(201);
    expect(thirdReceipt.status).toBe(201);
    expect(lot.status).toBe(201);

    const pageOne = await getAuth(
      '/inventory?kind=phones&page=1&pageSize=1',
      shop.accessToken,
    );
    const pageTwo = await getAuth(
      '/inventory?kind=phones&page=2&pageSize=1',
      shop.accessToken,
    );
    const byImei = await getAuth(
      `/inventory?kind=phones&q=${oldest}`,
      shop.accessToken,
    );
    const byBrand = await getAuth(
      '/inventory?kind=phones&brand=Samsung',
      shop.accessToken,
    );
    const balances = await getAuth(
      '/inventory?kind=balances&page=1&pageSize=20',
      shop.accessToken,
    );
    const leaked = await getAuth(
      `/inventory?kind=phones&q=${newest}`,
      other.accessToken,
    );
    const tooBig = await getAuth('/inventory?pageSize=80', shop.accessToken);
    const pageOneIds = itemIds(pageOne.body);
    const pageTwoIds = itemIds(pageTwo.body);

    expect(pageOne.body).toMatchObject({
      kind: 'phones',
      page: 1,
      pageSize: 1,
      total: 3,
      phonesTotal: 3,
    });
    expect(pageOne.body.items).toEqual([
      expect.objectContaining({ imei: newest }),
    ]);
    expect(pageTwo.body).toMatchObject({ page: 2, total: 3 });
    expect(pageTwo.body.items).toEqual([
      expect.objectContaining({ imei: middle }),
    ]);
    expect(pageOneIds).toHaveLength(1);
    expect(pageTwoIds).toHaveLength(1);
    expect(pageOneIds[0]).not.toBe(pageTwoIds[0]);
    expect(byImei.body).toMatchObject({ total: 1, phonesTotal: 3 });
    expect(byImei.body.items).toEqual([
      expect.objectContaining({ imei: oldest }),
    ]);
    expect(byBrand.body.total).toBe(1);
    expect(balances.body).toMatchObject({
      kind: 'balances',
      total: 1,
      phonesTotal: 3,
      balancesTotal: 1,
    });
    expect(JSON.stringify(pageOne.body.items)).not.toContain(
      'quantityRemaining',
    );
    expect(JSON.stringify(balances.body.items)).not.toContain(newest);
    expect(leaked.body).toMatchObject({ items: [], total: 0, phonesTotal: 0 });
    expect(tooBig.status).toBe(422);
    expect(shop.tenantId).not.toBe(other.tenantId);
  });
});
