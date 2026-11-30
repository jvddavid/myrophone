/// <reference types="bun" />

import { isImei } from '@myrophone/shared';

type PhonePlatform = 'ANDROID' | 'IPHONE';

export interface DemoShelfProduct {
  key: string;
  type: 'PHONE';
  platform: PhonePlatform;
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: true;
}

export interface DemoShelfReceipt {
  productKey: string;
  receivedAt: string;
  unitCostCents: number;
  imeis: readonly string[];
}

export interface DemoPhoneShelf {
  products: readonly DemoShelfProduct[];
  receipts: readonly DemoShelfReceipt[];
}

interface ShelfConfig {
  suffix: string;
  configuration: string;
  salePriceCents: number;
}

interface ShelfModel {
  key: string;
  brand: string;
  platform: PhonePlatform;
  name: string;
  configs: readonly [ShelfConfig, ShelfConfig];
}

const targetUnits = 294;
const imeiPrefix = '35924010';
const firstSerial = 240_000;
const quantityWave = [5, 8, 6, 10, 4, 7, 9, 6, 9, 6] as const;

const shelfModels: readonly ShelfModel[] = [
  {
    key: 'a56',
    brand: 'Samsung',
    platform: 'ANDROID',
    name: 'Galaxy A56',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, preto',
        salePriceCents: 189_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 219_900,
      },
    ],
  },
  {
    key: 's25',
    brand: 'Samsung',
    platform: 'ANDROID',
    name: 'Galaxy S25',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 12 GB RAM, azul',
        salePriceCents: 449_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 12 GB RAM, azul',
        salePriceCents: 499_900,
      },
    ],
  },
  {
    key: 'g56',
    brand: 'Motorola',
    platform: 'ANDROID',
    name: 'Moto G56',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, verde',
        salePriceCents: 129_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, verde',
        salePriceCents: 149_900,
      },
    ],
  },
  {
    key: 'edge60',
    brand: 'Motorola',
    platform: 'ANDROID',
    name: 'Edge 60',
    configs: [
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, cinza',
        salePriceCents: 249_900,
      },
      {
        suffix: '512',
        configuration: '512 GB, 12 GB RAM, cinza',
        salePriceCents: 299_900,
      },
    ],
  },
  {
    key: 'iphone15',
    brand: 'Apple',
    platform: 'IPHONE',
    name: 'iPhone 15',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, preto',
        salePriceCents: 419_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, preto',
        salePriceCents: 469_900,
      },
    ],
  },
  {
    key: 'iphone16e',
    brand: 'Apple',
    platform: 'IPHONE',
    name: 'iPhone 16e',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, branco',
        salePriceCents: 389_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, branco',
        salePriceCents: 439_900,
      },
    ],
  },
  {
    key: 'note14',
    brand: 'Xiaomi',
    platform: 'ANDROID',
    name: 'Redmi Note 14',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 6 GB RAM, preto',
        salePriceCents: 119_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 144_900,
      },
    ],
  },
  {
    key: 'redmi14c',
    brand: 'Xiaomi',
    platform: 'ANDROID',
    name: 'Redmi 14C',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 4 GB RAM, azul',
        salePriceCents: 89_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, azul',
        salePriceCents: 109_900,
      },
    ],
  },
  {
    key: 'pocox7',
    brand: 'Xiaomi',
    platform: 'ANDROID',
    name: 'Poco X7',
    configs: [
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, verde',
        salePriceCents: 179_900,
      },
      {
        suffix: '512',
        configuration: '512 GB, 12 GB RAM, verde',
        salePriceCents: 219_900,
      },
    ],
  },
  {
    key: 'note60',
    brand: 'Realme',
    platform: 'ANDROID',
    name: 'Note 60',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 4 GB RAM, preto',
        salePriceCents: 79_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 99_900,
      },
    ],
  },
  {
    key: 'c75',
    brand: 'Realme',
    platform: 'ANDROID',
    name: 'C75',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, dourado',
        salePriceCents: 109_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, dourado',
        salePriceCents: 129_900,
      },
    ],
  },
  {
    key: 'realme14',
    brand: 'Realme',
    platform: 'ANDROID',
    name: 'Realme 14',
    configs: [
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, cinza',
        salePriceCents: 169_900,
      },
      {
        suffix: '512',
        configuration: '512 GB, 12 GB RAM, cinza',
        salePriceCents: 199_900,
      },
    ],
  },
  {
    key: 'hot50',
    brand: 'Infinix',
    platform: 'ANDROID',
    name: 'Hot 50',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, preto',
        salePriceCents: 99_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 119_900,
      },
    ],
  },
  {
    key: 'smart9',
    brand: 'Infinix',
    platform: 'ANDROID',
    name: 'Smart 9',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 4 GB RAM, verde',
        salePriceCents: 69_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 4 GB RAM, verde',
        salePriceCents: 84_900,
      },
    ],
  },
  {
    key: 'note40',
    brand: 'Infinix',
    platform: 'ANDROID',
    name: 'Note 40',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, dourado',
        salePriceCents: 119_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, dourado',
        salePriceCents: 139_900,
      },
    ],
  },
  {
    key: 'oppo-a60',
    brand: 'Oppo',
    platform: 'ANDROID',
    name: 'A60',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, roxo',
        salePriceCents: 119_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, roxo',
        salePriceCents: 139_900,
      },
    ],
  },
  {
    key: 'oppo-a5',
    brand: 'Oppo',
    platform: 'ANDROID',
    name: 'A5',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 6 GB RAM, preto',
        salePriceCents: 149_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 179_900,
      },
    ],
  },
  {
    key: 'reno13',
    brand: 'Oppo',
    platform: 'ANDROID',
    name: 'Reno 13',
    configs: [
      {
        suffix: '256',
        configuration: '256 GB, 12 GB RAM, cinza',
        salePriceCents: 299_900,
      },
      {
        suffix: '512',
        configuration: '512 GB, 12 GB RAM, cinza',
        salePriceCents: 349_900,
      },
    ],
  },
  {
    key: 'pixel8a',
    brand: 'Google',
    platform: 'ANDROID',
    name: 'Pixel 8a',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, verde',
        salePriceCents: 249_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, verde',
        salePriceCents: 289_900,
      },
    ],
  },
  {
    key: 'pixel9a',
    brand: 'Google',
    platform: 'ANDROID',
    name: 'Pixel 9a',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 8 GB RAM, preto',
        salePriceCents: 319_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 8 GB RAM, preto',
        salePriceCents: 359_900,
      },
    ],
  },
  {
    key: 'pixel9',
    brand: 'Google',
    platform: 'ANDROID',
    name: 'Pixel 9',
    configs: [
      {
        suffix: '128',
        configuration: '128 GB, 12 GB RAM, rosa',
        salePriceCents: 429_900,
      },
      {
        suffix: '256',
        configuration: '256 GB, 12 GB RAM, rosa',
        salePriceCents: 479_900,
      },
    ],
  },
];

function luhnCheckDigit(body: string): string {
  let sum = 0;
  let doubleDigit = true;

  for (let index = body.length - 1; index >= 0; index -= 1) {
    let digit = body.charCodeAt(index) - 48;

    if (doubleDigit) {
      digit *= 2;

      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return String((10 - (sum % 10)) % 10);
}

function imeiFromSerial(serial: number): string {
  const body = `${imeiPrefix}${String(serial).padStart(6, '0')}`;

  if (body.length !== 14) {
    throw new Error(`IMEI body must have 14 digits: ${body}`);
  }

  const imei = `${body}${luhnCheckDigit(body)}`;

  if (!isImei(imei)) {
    throw new Error(`Generated IMEI failed Luhn: ${imei}`);
  }

  return imei;
}

function receiptCosts(salePriceCents: number): [number, number] {
  const older = Math.round((salePriceCents * 0.66) / 100) * 100;
  let newer = Math.round((salePriceCents * 0.73) / 100) * 100;

  if (newer <= older) {
    newer = older + 1_500;
  }

  return [older, newer];
}

function receiptDate(index: number, extraDays: number): string {
  const date = new Date(Date.UTC(2026, 7, 10, 13, 0, 0));
  date.setUTCDate(date.getUTCDate() + (index % 24) * 3 + extraDays);
  return date.toISOString();
}

function shelfQuantities(count: number): number[] {
  const quantities = Array.from(
    { length: count },
    (_, index) => quantityWave[index % quantityWave.length] ?? 7,
  );
  const last = quantities.length - 1;
  const sum = quantities.reduce((total, quantity) => total + quantity, 0);
  const adjusted = (quantities[last] ?? 0) + (targetUnits - sum);

  if (last < 0 || adjusted < 4 || adjusted > 12) {
    throw new Error(`Shelf quantity plan is out of range (${adjusted}).`);
  }

  quantities[last] = adjusted;
  return quantities;
}

function expectedModels(brand: string): number {
  if (brand === 'Samsung' || brand === 'Motorola' || brand === 'Apple') {
    return 2;
  }

  return 3;
}

function assertShelf(shelf: DemoPhoneShelf): void {
  const modelsByBrand = new Map<string, Set<string>>();
  const imeis = new Set<string>();
  let units = 0;

  for (const product of shelf.products) {
    if (product.platform === 'IPHONE' && product.brand !== 'Apple') {
      throw new Error(`Only Apple is iPhone: ${product.key}`);
    }

    if (product.platform === 'ANDROID' && product.brand === 'Apple') {
      throw new Error(`Apple phone must be iPhone: ${product.key}`);
    }

    const names = modelsByBrand.get(product.brand) ?? new Set<string>();
    names.add(product.name);
    modelsByBrand.set(product.brand, names);
  }

  const brands = [...modelsByBrand.keys()];

  if (brands.length !== 8) {
    throw new Error(`Shelf should cover 8 brands, found ${brands.length}.`);
  }

  for (const [brand, names] of modelsByBrand) {
    const expected = expectedModels(brand);

    if (names.size !== expected) {
      throw new Error(`${brand} should add ${expected} models, found ${names.size}.`);
    }
  }

  const costsByProduct = new Map<string, Set<number>>();

  for (const receipt of shelf.receipts) {
    if (receipt.imeis.length < 1) {
      throw new Error(`Empty receipt for ${receipt.productKey}`);
    }

    const costs = costsByProduct.get(receipt.productKey) ?? new Set<number>();

    if (costs.has(receipt.unitCostCents)) {
      throw new Error(`Duplicate receipt cost for ${receipt.productKey}`);
    }

    costs.add(receipt.unitCostCents);
    costsByProduct.set(receipt.productKey, costs);

    for (const imei of receipt.imeis) {
      if (!isImei(imei) || imeis.has(imei)) {
        throw new Error(`Invalid or duplicate shelf IMEI: ${imei}`);
      }

      imeis.add(imei);
      units += 1;
    }
  }

  for (const product of shelf.products) {
    const costs = costsByProduct.get(product.key);

    if (!costs || costs.size < 2) {
      throw new Error(`Product ${product.key} needs receipts with different costs.`);
    }
  }

  if (units !== targetUnits) {
    throw new Error(`Shelf should add ${targetUnits} phones, found ${units}.`);
  }
}

function buildDemoPhoneShelf(): DemoPhoneShelf {
  const configCount = shelfModels.reduce(
    (total, model) => total + model.configs.length,
    0,
  );
  const quantities = shelfQuantities(configCount);
  const products: DemoShelfProduct[] = [];
  const receipts: DemoShelfReceipt[] = [];
  let serial = firstSerial;
  let configIndex = 0;

  for (const model of shelfModels) {
    for (const config of model.configs) {
      const quantity = quantities[configIndex] ?? 0;
      const productKey = `${model.key}-${config.suffix}`;
      const [olderCost, newerCost] = receiptCosts(config.salePriceCents);
      const olderQuantity = Math.ceil(quantity / 2);
      const newerQuantity = quantity - olderQuantity;
      const batches = [
        {
          quantity: olderQuantity,
          unitCostCents: olderCost,
          receivedAt: receiptDate(configIndex, 0),
        },
        {
          quantity: newerQuantity,
          unitCostCents: newerCost,
          receivedAt: receiptDate(configIndex, 36),
        },
      ];

      products.push({
        key: productKey,
        type: 'PHONE',
        platform: model.platform,
        brand: model.brand,
        name: model.name,
        configuration: config.configuration,
        salePriceCents: config.salePriceCents,
        isActive: true,
      });

      for (const batch of batches) {
        if (batch.quantity < 1) {
          throw new Error(`Receipt for ${productKey} needs at least one phone.`);
        }

        const imeis: string[] = [];

        for (let offset = 0; offset < batch.quantity; offset += 1) {
          imeis.push(imeiFromSerial(serial));
          serial += 1;
        }

        receipts.push({
          productKey,
          receivedAt: batch.receivedAt,
          unitCostCents: batch.unitCostCents,
          imeis,
        });
      }

      configIndex += 1;
    }
  }

  const shelf = { products, receipts };
  assertShelf(shelf);
  return shelf;
}

export const demoPhoneShelf = buildDemoPhoneShelf();
