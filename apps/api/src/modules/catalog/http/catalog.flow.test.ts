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
    const stock = await getAuth('/inventory', shop.accessToken);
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
    const otherStock = await getAuth('/inventory', other.accessToken);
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
    expect(stock.status).toBe(200);
    expect(stock.body.phones).toEqual(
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
    expect(stock.body.balances).toEqual([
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
    expect(leakedReceipt.status).toBe(404);
    expect(leakedReceipt.body.error).toBe('PRODUCT_NOT_FOUND');
    expect(leakedProduct.status).toBe(404);
    expect(otherStock.body).toMatchObject({ phones: [], balances: [] });
    expect(otherCatalog.body).toMatchObject({ items: [] });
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
          configuration: billingInterval === 'MONTHLY' ? '' : 'Cobertura de teste',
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
    const stock = await getAuth('/inventory', shop.accessToken);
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
    expect(stock.body).toMatchObject({ phones: [], balances: [] });
    expect(otherCatalog.body).toMatchObject({ items: [] });
    expect(shop.tenantId).not.toBe(other.tenantId);
  });
});
