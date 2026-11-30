import type { PhoneStockItem } from './api';
import type { CatalogModel } from './product-model';

export const allBrands = 'todas';
export const phonePageSize = 20;
export const modelPageSize = 9;
export const shelfSearchDelayMs = 300;

export interface ShelfWindow<T> {
  page: number;
  pageCount: number;
  items: readonly T[];
  from: number;
  to: number;
  total: number;
}

export function normalizeShelfQuery(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

export function sortedBrands(brands: Iterable<string>): string[] {
  return [...new Set(brands)].sort((left, right) =>
    left.localeCompare(right, 'pt-BR'),
  );
}

export function shelfSpan(
  page: number,
  pageSize: number,
  shown: number,
): { from: number; to: number } {
  if (shown <= 0 || pageSize < 1 || page < 1) {
    return { from: 0, to: 0 };
  }

  const from = (page - 1) * pageSize + 1;

  return { from, to: from + shown - 1 };
}

export function shelfWindow<T>(
  items: readonly T[],
  page: number,
  size: number,
): ShelfWindow<T> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = total === 0 ? 0 : (current - 1) * size;
  const slice = items.slice(start, start + size);

  return {
    page: current,
    pageCount,
    items: slice,
    from: total === 0 ? 0 : start + 1,
    to: start + slice.length,
    total,
  };
}

function queryDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function matchesText(text: string, query: string): boolean {
  const needle = normalizeShelfQuery(query);

  if (!needle) {
    return true;
  }

  if (text.toLocaleLowerCase('pt-BR').includes(needle)) {
    return true;
  }

  const digits = queryDigits(query);

  return digits.length >= 4 && digits === queryDigits(needle) && text.includes(digits);
}

function matchesBrand(brand: string, selected: string): boolean {
  return selected === allBrands || brand === selected;
}

export function filterPhones(
  phones: readonly PhoneStockItem[],
  query: string,
  brand: string,
): PhoneStockItem[] {
  return phones.filter((phone) => {
    if (!matchesBrand(phone.product.brand, brand)) {
      return false;
    }

    return matchesText(
      `${phone.product.brand} ${phone.product.name} ${phone.product.configuration} ${phone.imei}`,
      query,
    );
  });
}

export function filterCatalogModels(
  models: readonly CatalogModel[],
  query: string,
  brand: string,
): CatalogModel[] {
  return models.filter((model) => {
    if (!matchesBrand(model.brand, brand)) {
      return false;
    }

    const parts = [model.brand, model.name];

    for (const variation of model.variations) {
      parts.push(variation.headline);

      if (variation.detail) {
        parts.push(variation.detail);
      }

      parts.push(variation.product.configuration);
    }

    return matchesText(parts.join(' '), query);
  });
}
