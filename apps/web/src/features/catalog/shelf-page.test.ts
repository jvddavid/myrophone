import { describe, expect, it } from 'vitest';
import type { PhoneStockItem } from './api';
import type { CatalogModel } from './product-model';
import {
  allBrands,
  filterCatalogModels,
  filterPhones,
  phonePageSize,
  shelfSpan,
  shelfWindow,
  sortedBrands,
} from './shelf-page';

function phone(id: string, brand: string, name: string, imei: string): PhoneStockItem {
  return {
    id,
    imei,
    unitCostCents: 100_000,
    arrivedAt: '2026-11-01T13:00:00.000Z',
    status: 'IN_STOCK',
    product: {
      id: `${id}-product`,
      brand,
      name,
      configuration: '128 GB, 8 GB RAM, preto',
      platform: brand === 'Apple' ? 'IPHONE' : 'ANDROID',
      salePriceCents: 150_000,
    },
  };
}

describe('shelfSpan', () => {
  it('describes the visible range of a page', () => {
    expect(shelfSpan(2, phonePageSize, 20)).toEqual({ from: 21, to: 40 });
    expect(shelfSpan(1, phonePageSize, 0)).toEqual({ from: 0, to: 0 });
  });
});

describe('shelfWindow', () => {
  it('pages a long phone list and clamps the page', () => {
    const items = Array.from({ length: 45 }, (_, index) => index);
    const first = shelfWindow(items, 1, phonePageSize);
    const last = shelfWindow(items, 9, phonePageSize);

    expect(first).toMatchObject({
      page: 1,
      pageCount: 3,
      from: 1,
      to: 20,
      total: 45,
    });
    expect(first.items).toHaveLength(20);
    expect(last).toMatchObject({ page: 3, from: 41, to: 45 });
    expect(last.items).toEqual([40, 41, 42, 43, 44]);
  });
});

describe('filterPhones', () => {
  const phones = [
    phone('a', 'Samsung', 'Galaxy A56', '359240100000018'),
    phone('b', 'Apple', 'iPhone 15', '359240100000026'),
  ];

  it('finds a model, a brand or an IMEI', () => {
    expect(filterPhones(phones, 'a56', allBrands).map((item) => item.id)).toEqual(['a']);
    expect(filterPhones(phones, '359240100000026', allBrands).map((item) => item.id)).toEqual([
      'b',
    ]);
    expect(filterPhones(phones, '', 'Apple').map((item) => item.id)).toEqual(['b']);
  });

  it('sorts brand names in Portuguese', () => {
    expect(sortedBrands(['Xiaomi', 'Apple', 'Samsung'])).toEqual([
      'Apple',
      'Samsung',
      'Xiaomi',
    ]);
  });
});

describe('filterCatalogModels', () => {
  const models = [
    {
      key: 'samsung',
      type: 'PHONE',
      platform: 'ANDROID',
      brand: 'Samsung',
      name: 'Galaxy A56',
      iconKind: 'phone',
      variations: [
        {
          product: {
            id: 'a56',
            type: 'PHONE',
            platform: 'ANDROID',
            billingInterval: null,
            brand: 'Samsung',
            name: 'Galaxy A56',
            configuration: '256 GB, 8 GB RAM, preto',
            salePriceCents: 219_900,
            isActive: true,
          },
          headline: '256 GB · 8 GB RAM',
          detail: 'preto',
          storageGb: 256,
          ramGb: 8,
        },
      ],
    },
  ] as const satisfies readonly CatalogModel[];

  it('matches storage text and brand', () => {
    expect(filterCatalogModels(models, '256', allBrands)).toHaveLength(1);
    expect(filterCatalogModels(models, 'a56', 'Motorola')).toHaveLength(0);
  });
});
