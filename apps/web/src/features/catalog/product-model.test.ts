import { describe, expect, it } from 'vitest';
import type { CatalogProduct, PhoneStockItem, StockBalanceItem } from './api';
import { billingIntervalLabels } from './labels';
import {
  catalogIconKind,
  catalogTabsFor,
  defaultPhonePlatform,
  groupBalanceStock,
  groupCatalog,
  groupPhoneStock,
  readPhoneSpec,
  selectedVariation,
} from './product-model';

function product(
  overrides: Partial<CatalogProduct> & Pick<CatalogProduct, 'id' | 'type' | 'name'>,
): CatalogProduct {
  return {
    platform: overrides.type === 'PHONE' ? 'ANDROID' : null,
    billingInterval: null,
    brand: 'Samsung',
    configuration: '128 GB, preto',
    salePriceCents: 100_000,
    isActive: true,
    ...overrides,
  };
}

describe('readPhoneSpec', () => {
  it('reads storage and leaves the rest of the configuration', () => {
    expect(readPhoneSpec('128 GB, preto')).toEqual({
      headline: '128 GB',
      detail: 'preto',
      storageGb: 128,
      ramGb: null,
    });
    expect(readPhoneSpec('64 GB, preto, fora de linha')).toEqual({
      headline: '64 GB',
      detail: 'preto, fora de linha',
      storageGb: 64,
      ramGb: null,
    });
  });

  it('reads RAM only when the text says RAM', () => {
    expect(readPhoneSpec('128 GB, 8 GB RAM, preto')).toEqual({
      headline: '128 GB · 8 GB RAM',
      detail: 'preto',
      storageGb: 128,
      ramGb: 8,
    });
    expect(readPhoneSpec('RAM de 8 GB, 256 GB')).toMatchObject({
      headline: '256 GB · 8 GB RAM',
      storageGb: 256,
      ramGb: 8,
    });
  });

  it('keeps the whole line when storage is ambiguous or too small to be internal memory', () => {
    expect(readPhoneSpec('8 GB, preto').headline).toBe('8 GB, preto');
    expect(readPhoneSpec('128 GB ou 256 GB').headline).toBe('128 GB ou 256 GB');
    expect(readPhoneSpec('128 GB ou 256 GB').storageGb).toBeNull();
  });

  it('reads one or two terabytes as storage', () => {
    expect(readPhoneSpec('1 TB, azul')).toMatchObject({
      headline: '1 TB',
      detail: 'azul',
      storageGb: 1024,
    });
  });
});

describe('groupCatalog', () => {
  const shelf: CatalogProduct[] = [
    product({
      id: 'a17-128',
      type: 'PHONE',
      name: 'Galaxy A17',
      configuration: '128 GB, preto',
      salePriceCents: 129_900,
    }),
    product({
      id: 'a17-256',
      type: 'PHONE',
      name: 'Galaxy A17',
      configuration: '256 GB, preto',
      salePriceCents: 149_900,
    }),
    product({
      id: 'moto',
      type: 'PHONE',
      brand: 'Motorola',
      name: 'Moto G86',
      configuration: '256 GB, verde',
      salePriceCents: 179_900,
    }),
    product({
      id: 'iphone',
      type: 'PHONE',
      platform: 'IPHONE',
      brand: 'Apple',
      name: 'iPhone 16',
      configuration: '128 GB, preto',
      salePriceCents: 549_900,
    }),
    product({
      id: 'a05s',
      type: 'PHONE',
      name: 'Galaxy A05s',
      configuration: '64 GB, preto, fora de linha',
      salePriceCents: 69_900,
      isActive: false,
    }),
    product({
      id: 'case-a17',
      type: 'ACCESSORY',
      name: 'Capinha silicone',
      configuration: 'Preta, compatível com Galaxy A17 128 GB e 256 GB',
      salePriceCents: 3_990,
    }),
    product({
      id: 'glass',
      type: 'ACCESSORY',
      name: 'Película de vidro',
      configuration: 'Compatível com Galaxy A17',
      salePriceCents: 2_990,
    }),
    product({
      id: 'earbud',
      type: 'ACCESSORY',
      brand: 'Baseus',
      name: 'Fone Bluetooth Bowie',
      configuration: 'Compatível com Galaxy A17 e iPhone 16',
      salePriceCents: 8_990,
    }),
    product({
      id: 'screen',
      type: 'PART',
      name: 'Tela',
      configuration: 'Display completo, compatível com Galaxy A17 128 GB e 256 GB',
      salePriceCents: 28_900,
    }),
    product({
      id: 'mount',
      type: 'OTHER',
      brand: 'Genérica',
      name: 'Suporte veicular',
      configuration: 'Ventosa, fora de linha',
      salePriceCents: 1_990,
      isActive: false,
    }),
  ];

  it('keeps each storage and price on the same model card', () => {
    const models = groupCatalog(shelf);
    const galaxy = models.find((model) => model.name === 'Galaxy A17');

    expect(galaxy?.brand).toBe('Samsung');
    expect(galaxy?.platform).toBe('ANDROID');
    expect(galaxy?.iconKind).toBe('phone');
    expect(galaxy?.variations.map((variation) => variation.headline)).toEqual([
      '128 GB',
      '256 GB',
    ]);
    expect(galaxy?.variations.map((variation) => variation.detail)).toEqual([
      'preto',
      'preto',
    ]);
    expect(
      galaxy?.variations.map((variation) => variation.product.salePriceCents),
    ).toEqual([129_900, 149_900]);
  });

  it('does not merge Android with iPhone or different commercial names', () => {
    const models = groupCatalog(shelf);
    const phones = models.filter((model) => model.type === 'PHONE');

    expect(phones.map((model) => model.name)).toEqual([
      'Galaxy A05s',
      'Galaxy A17',
      'iPhone 16',
      'Moto G86',
    ]);
    expect(phones.find((model) => model.name === 'iPhone 16')?.platform).toBe(
      'IPHONE',
    );
    expect(phones.find((model) => model.name === 'Galaxy A05s')?.variations[0]?.product.isActive).toBe(
      false,
    );
  });

  it('keeps accessory and part configuration intact and picks an icon from the name', () => {
    const models = groupCatalog(shelf);
    const capinha = models.find((model) => model.name === 'Capinha silicone');
    const pelicula = models.find((model) => model.name === 'Película de vidro');
    const fone = models.find((model) => model.name === 'Fone Bluetooth Bowie');
    const tela = models.find((model) => model.name === 'Tela');
    const suporte = models.find((model) => model.name === 'Suporte veicular');

    expect(capinha?.iconKind).toBe('case');
    expect(capinha?.variations[0]?.headline).toBe(
      'Preta, compatível com Galaxy A17 128 GB e 256 GB',
    );
    expect(pelicula?.iconKind).toBe('film');
    expect(fone?.iconKind).toBe('audio');
    expect(tela?.iconKind).toBe('part');
    expect(tela?.variations[0]?.headline).toContain('128 GB e 256 GB');
    expect(suporte?.iconKind).toBe('other');
    expect(catalogTabsFor(shelf)).toEqual([
      'PHONE',
      'ACCESSORY',
      'PART',
      'SUBSCRIPTION',
      'OTHER',
    ]);
  });

  it('shows the period on a subscription card and skips stock', () => {
    const plans = [
      product({
        id: 'monthly',
        type: 'SUBSCRIPTION',
        brand: 'MyroPhone',
        name: 'Proteção',
        configuration: 'Troca e reparo de tela',
        salePriceCents: 3_990,
        billingInterval: 'MONTHLY',
      }),
      product({
        id: 'biweekly',
        type: 'SUBSCRIPTION',
        brand: 'MyroPhone',
        name: 'Troca de película',
        configuration: '',
        salePriceCents: 1_990,
        billingInterval: 'BIWEEKLY',
      }),
      product({
        id: 'yearly',
        type: 'SUBSCRIPTION',
        brand: 'MyroPhone',
        name: 'Suporte',
        configuration: 'Atendimento no ano',
        salePriceCents: 14_900,
        billingInterval: 'YEARLY',
      }),
      product({
        id: 'weekly',
        type: 'SUBSCRIPTION',
        brand: 'MyroPhone',
        name: 'Backup',
        configuration: 'Cópia semanal',
        salePriceCents: 990,
        billingInterval: 'WEEKLY',
      }),
    ];
    const models = groupCatalog(plans);
    const protecao = models.find((model) => model.name === 'Proteção');
    const pelicula = models.find((model) => model.name === 'Troca de película');

    expect(models.map((model) => model.iconKind)).toEqual([
      'subscription',
      'subscription',
      'subscription',
      'subscription',
    ]);
    expect(protecao?.variations[0]?.headline).toBe(billingIntervalLabels.MONTHLY);
    expect(protecao?.variations[0]?.detail).toBe('Troca e reparo de tela');
    expect(protecao?.variations[0]?.product.salePriceCents).toBe(3_990);
    expect(pelicula?.variations[0]?.headline).toBe(billingIntervalLabels.BIWEEKLY);
    expect(pelicula?.variations[0]?.detail).toBeNull();
    expect(models.find((model) => model.name === 'Suporte')?.variations[0]?.headline).toBe(
      billingIntervalLabels.YEARLY,
    );
    expect(models.find((model) => model.name === 'Backup')?.variations[0]?.headline).toBe(
      billingIntervalLabels.WEEKLY,
    );
  });
});

describe('stock grouping', () => {
  it('stacks IMEIs under the variation and keeps a second storage beside it', () => {
    const phones: PhoneStockItem[] = [
      {
        id: 'unit-1',
        imei: '990000000000010',
        unitCostCents: 89_000,
        arrivedAt: '2026-10-02T13:00:00.000Z',
        status: 'IN_STOCK',
        product: {
          id: 'a17-128',
          brand: 'Samsung',
          name: 'Galaxy A17',
          configuration: '128 GB, preto',
          platform: 'ANDROID',
          salePriceCents: 129_900,
        },
      },
      {
        id: 'unit-2',
        imei: '990000000000002',
        unitCostCents: 94_500,
        arrivedAt: '2026-10-21T13:00:00.000Z',
        status: 'IN_STOCK',
        product: {
          id: 'a17-128',
          brand: 'Samsung',
          name: 'Galaxy A17',
          configuration: '128 GB, preto',
          platform: 'ANDROID',
          salePriceCents: 129_900,
        },
      },
      {
        id: 'unit-4',
        imei: '990000000000044',
        unitCostCents: 108_500,
        arrivedAt: '2026-11-03T13:00:00.000Z',
        status: 'IN_STOCK',
        product: {
          id: 'a17-256',
          brand: 'Samsung',
          name: 'Galaxy A17',
          configuration: '256 GB, preto',
          platform: 'ANDROID',
          salePriceCents: 149_900,
        },
      },
    ];
    const [model] = groupPhoneStock(phones);

    expect(model?.name).toBe('Galaxy A17');
    expect(model?.variations.map((variation) => variation.headline)).toEqual([
      '128 GB',
      '256 GB',
    ]);
    expect(model?.variations[0]?.lines.map((line) => line.unitCostCents)).toEqual([
      89_000,
      94_500,
    ]);
    expect(model?.variations[1]?.lines.map((line) => line.unitCostCents)).toEqual([
      108_500,
    ]);
  });

  it('keeps each accessory lot and its own cost', () => {
    const balances: StockBalanceItem[] = [
      {
        id: 'lot-1',
        quantityReceived: 20,
        quantityRemaining: 12,
        unitCostCents: 1_800,
        receivedAt: '2026-10-02T13:00:00.000Z',
        product: {
          id: 'case-a17',
          type: 'ACCESSORY',
          brand: 'Samsung',
          name: 'Capinha silicone',
          configuration: 'Preta, compatível com Galaxy A17',
          salePriceCents: 3_990,
        },
      },
      {
        id: 'lot-2',
        quantityReceived: 10,
        quantityRemaining: 4,
        unitCostCents: 2_200,
        receivedAt: '2026-11-02T13:00:00.000Z',
        product: {
          id: 'case-a17',
          type: 'ACCESSORY',
          brand: 'Samsung',
          name: 'Capinha silicone',
          configuration: 'Preta, compatível com Galaxy A17',
          salePriceCents: 3_990,
        },
      },
    ];
    const [model] = groupBalanceStock(balances);

    expect(model?.iconKind).toBe('case');
    expect(model?.variations).toHaveLength(1);
    expect(model?.variations[0]?.lines.map((line) => line.unitCostCents)).toEqual([
      1_800,
      2_200,
    ]);
  });
});

describe('receipt selection', () => {
  it('uses the only variation and asks for an id when there are two', () => {
    const [model] = groupCatalog([
      product({ id: 'only', type: 'ACCESSORY', name: 'Capinha silicone' }),
    ]);

    expect(selectedVariation(model ?? null, '')?.id).toBe('only');

    const galaxy = groupCatalog([
      product({ id: 'a', type: 'PHONE', name: 'Galaxy A17', configuration: '128 GB' }),
      product({
        id: 'b',
        type: 'PHONE',
        name: 'Galaxy A17',
        configuration: '256 GB',
        salePriceCents: 200_000,
      }),
    ])[0];

    expect(selectedVariation(galaxy ?? null, '')).toBeNull();
    expect(selectedVariation(galaxy ?? null, 'b')?.salePriceCents).toBe(200_000);
  });

  it('opens iPhone when the shelf has no Android', () => {
    expect(
      defaultPhonePlatform([
        { type: 'PHONE', platform: 'IPHONE' },
      ]),
    ).toBe('IPHONE');
    expect(catalogIconKind({
      type: 'ACCESSORY',
      name: 'Película de vidro',
      configuration: 'Compatível com Galaxy A17',
    })).toBe('film');
    expect(catalogTabsFor([{ type: 'PHONE' }])).toEqual([
      'PHONE',
      'ACCESSORY',
      'PART',
      'SUBSCRIPTION',
    ]);
  });
});
