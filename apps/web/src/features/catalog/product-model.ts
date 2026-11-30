import type {
  CatalogProduct,
  PhoneStockItem,
  StockBalanceItem,
} from './api';
import {
  type BillingInterval,
  type PhonePlatform,
  type ProductType,
  billingIntervalLabels,
  productTypes,
} from './labels';

export type CatalogIconKind =
  | 'phone'
  | 'case'
  | 'film'
  | 'audio'
  | 'part'
  | 'subscription'
  | 'other';

export interface PhoneSpec {
  headline: string;
  detail: string | null;
  storageGb: number | null;
  ramGb: number | null;
}

export interface CatalogVariation {
  product: CatalogProduct;
  headline: string;
  detail: string | null;
  storageGb: number | null;
  ramGb: number | null;
}

export interface CatalogModel {
  key: string;
  type: ProductType;
  platform: PhonePlatform | null;
  brand: string;
  name: string;
  iconKind: CatalogIconKind;
  variations: CatalogVariation[];
}

export interface StockVariation<TLine> {
  key: string;
  headline: string;
  detail: string | null;
  lines: TLine[];
}

export interface StockModel<TLine> {
  key: string;
  brand: string;
  name: string;
  platform: PhonePlatform | null;
  iconKind: CatalogIconKind;
  variations: StockVariation<TLine>[];
}

export interface ModelSection {
  type: ProductType;
  models: CatalogModel[];
}

interface TextSpan {
  start: number;
  end: number;
  gb: number;
  label: string;
}

interface ItemRef {
  id: string;
  type: ProductType;
  platform: PhonePlatform | null;
  billingInterval: BillingInterval | null;
  brand: string;
  name: string;
  configuration: string;
}

interface VariationBucket<TLine> {
  key: string;
  configuration: string;
  spec: PhoneSpec;
  lines: TLine[];
}

interface ModelBucket<TLine> {
  key: string;
  type: ProductType;
  platform: PhonePlatform | null;
  brand: string;
  name: string;
  labelId: string;
  variations: Map<string, VariationBucket<TLine>>;
}

const storageSizes = new Set([16, 32, 64, 128, 256, 512, 1024]);
const ramAfterStorage = /(\d{1,2})\s*GB\s*(?:de\s+)?RAM\b/gi;
const ramBeforeStorage = /\bRAM\s*(?:de\s+)?(\d{1,2})\s*GB\b/gi;
const capacityPattern = /\b(\d{1,4})\s*(GB|TB)\b/gi;
const casePattern = /\b(capinhas?|capas?|cases?)\b/i;
const filmPattern = /\b(pel[ií]culas?)\b/i;
const audioPattern = /\b(fones?|headphones?|headsets?|earbuds?)\b/i;

function normalizeKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

function modelKey(ref: ItemRef): string {
  return [
    ref.type,
    ref.platform ?? '',
    normalizeKey(ref.brand),
    normalizeKey(ref.name),
  ].join('\u0000');
}

function matchesOf(pattern: RegExp, text: string): RegExpMatchArray[] {
  pattern.lastIndex = 0;
  return [...text.matchAll(pattern)];
}

function singleSpan(spans: readonly TextSpan[]): TextSpan | null {
  const kept: TextSpan[] = [];

  for (const span of spans) {
    const overlaps = kept.some(
      (item) => item.start < span.end && span.start < item.end,
    );

    if (!overlaps) {
      kept.push(span);
    }
  }

  return kept.length === 1 ? kept[0] : null;
}

function ramSpans(text: string): TextSpan[] {
  const spans: TextSpan[] = [];

  for (const pattern of [ramAfterStorage, ramBeforeStorage]) {
    for (const match of matchesOf(pattern, text)) {
      const gb = Number(match[1]);
      const start = match.index ?? 0;

      if (!Number.isInteger(gb) || gb < 1) {
        continue;
      }

      spans.push({
        start,
        end: start + match[0].length,
        gb,
        label: `${gb} GB RAM`,
      });
    }
  }

  return spans;
}

function storageSpans(text: string): TextSpan[] {
  const spans: TextSpan[] = [];

  for (const match of matchesOf(capacityPattern, text)) {
    const amount = Number(match[1]);
    const unit = (match[2] ?? '').toUpperCase();
    const start = match.index ?? 0;
    const end = start + match[0].length;

    if (unit === 'GB' && storageSizes.has(amount)) {
      spans.push({ start, end, gb: amount, label: `${amount} GB` });
    }

    if (unit === 'TB' && (amount === 1 || amount === 2)) {
      spans.push({ start, end, gb: amount * 1024, label: `${amount} TB` });
    }
  }

  return spans;
}

function removeSpans(text: string, spans: readonly TextSpan[]): string {
  const ordered = [...spans].sort((left, right) => right.start - left.start);
  let next = text;

  for (const span of ordered) {
    next = `${next.slice(0, span.start)} ${next.slice(span.end)}`;
  }

  return next;
}

function tidyDetail(value: string): string | null {
  const cleaned = value
    .replace(/\s+/g, ' ')
    .replace(/\s*([,;·])\s*/g, '$1 ')
    .replace(/^(?:[,;·]\s*)+/, '')
    .replace(/(?:\s*[,;·])+\s*$/, '')
    .replace(/(?:[,;·]\s*){2,}/g, ', ')
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}

export function readPhoneSpec(configuration: string): PhoneSpec {
  const ram = singleSpan(ramSpans(configuration));
  const storage = singleSpan(
    storageSpans(configuration).filter((span) =>
      ram ? span.end <= ram.start || span.start >= ram.end : true,
    ),
  );
  const removed = [ram, storage].filter((span) => span !== null);

  if (removed.length === 0) {
    return {
      headline: configuration.trim(),
      detail: null,
      storageGb: null,
      ramGb: null,
    };
  }

  const headline = [storage?.label, ram?.label]
    .filter((label) => label !== undefined)
    .join(' · ');

  return {
    headline,
    detail: tidyDetail(removeSpans(configuration, removed)),
    storageGb: storage?.gb ?? null,
    ramGb: ram?.gb ?? null,
  };
}

export function readCatalogLine(
  type: ProductType,
  configuration: string,
  billingInterval: BillingInterval | null = null,
): PhoneSpec {
  if (type === 'PHONE') {
    return readPhoneSpec(configuration);
  }

  if (type === 'SUBSCRIPTION') {
    const description = configuration.trim();

    return {
      headline: billingInterval
        ? billingIntervalLabels[billingInterval]
        : description,
      detail: billingInterval && description.length > 0 ? description : null,
      storageGb: null,
      ramGb: null,
    };
  }

  return {
    headline: configuration.trim(),
    detail: null,
    storageGb: null,
    ramGb: null,
  };
}

export function catalogIconKind(input: {
  type: ProductType;
  name: string;
  configuration: string;
}): CatalogIconKind {
  if (input.type === 'PHONE') {
    return 'phone';
  }

  if (input.type === 'SUBSCRIPTION') {
    return 'subscription';
  }

  if (input.type === 'PART') {
    return 'part';
  }

  if (input.type === 'ACCESSORY') {
    const text = `${input.name} ${input.configuration}`;

    if (casePattern.test(text)) {
      return 'case';
    }

    if (filmPattern.test(text)) {
      return 'film';
    }

    if (audioPattern.test(text)) {
      return 'audio';
    }
  }

  return 'other';
}

export function variationText(variation: {
  headline: string;
  detail: string | null;
}): string {
  if (!variation.detail) {
    return variation.headline;
  }

  return `${variation.headline} · ${variation.detail}`;
}

export function isCatalogType(value: string): value is ProductType {
  return productTypes.some((type) => type === value);
}

export function isPhonePlatform(value: string): value is PhonePlatform {
  return value === 'ANDROID' || value === 'IPHONE';
}

const alwaysVisibleTabs = [
  'PHONE',
  'ACCESSORY',
  'PART',
  'SUBSCRIPTION',
] as const satisfies readonly ProductType[];

export function catalogTabsFor(
  products: readonly { type: ProductType }[],
): ProductType[] {
  if (products.some((product) => product.type === 'OTHER')) {
    return [...alwaysVisibleTabs, 'OTHER'];
  }

  return [...alwaysVisibleTabs];
}

export function defaultPhonePlatform(
  products: readonly {
    type: ProductType;
    platform: PhonePlatform | null;
  }[],
): PhonePlatform {
  const hasAndroid = products.some(
    (product) => product.type === 'PHONE' && product.platform === 'ANDROID',
  );

  if (hasAndroid) {
    return 'ANDROID';
  }

  const hasIphone = products.some(
    (product) => product.type === 'PHONE' && product.platform === 'IPHONE',
  );

  return hasIphone ? 'IPHONE' : 'ANDROID';
}

function absorb<TLine>(
  buckets: Map<string, ModelBucket<TLine>>,
  line: TLine,
  ref: ItemRef,
): void {
  const key = modelKey(ref);
  let bucket = buckets.get(key);

  if (!bucket) {
    bucket = {
      key,
      type: ref.type,
      platform: ref.platform,
      brand: ref.brand,
      name: ref.name,
      labelId: ref.id,
      variations: new Map(),
    };
    buckets.set(key, bucket);
  } else if (ref.id < bucket.labelId) {
    bucket.brand = ref.brand;
    bucket.name = ref.name;
    bucket.platform = ref.platform;
    bucket.labelId = ref.id;
  }

  let variation = bucket.variations.get(ref.id);

  if (!variation) {
    variation = {
      key: ref.id,
      configuration: ref.configuration,
      spec: readCatalogLine(ref.type, ref.configuration, ref.billingInterval),
      lines: [],
    };
    bucket.variations.set(ref.id, variation);
  }

  variation.lines.push(line);
}

function compareVariations<TLine>(
  left: VariationBucket<TLine>,
  right: VariationBucket<TLine>,
): number {
  const storageLeft = left.spec.storageGb ?? Number.POSITIVE_INFINITY;
  const storageRight = right.spec.storageGb ?? Number.POSITIVE_INFINITY;

  if (storageLeft !== storageRight) {
    return storageLeft - storageRight;
  }

  const ramLeft = left.spec.ramGb ?? Number.POSITIVE_INFINITY;
  const ramRight = right.spec.ramGb ?? Number.POSITIVE_INFINITY;

  if (ramLeft !== ramRight) {
    return ramLeft - ramRight;
  }

  const configuration = left.configuration.localeCompare(
    right.configuration,
    'pt-BR',
  );

  if (configuration !== 0) {
    return configuration;
  }

  return left.key.localeCompare(right.key);
}

function iconFromBucket<TLine>(bucket: ModelBucket<TLine>): CatalogIconKind {
  const configuration = [...bucket.variations.values()]
    .map((variation) => variation.configuration)
    .join(' ');

  return catalogIconKind({
    type: bucket.type,
    name: bucket.name,
    configuration,
  });
}

interface FinishedVariation<TLine> {
  key: string;
  headline: string;
  detail: string | null;
  storageGb: number | null;
  ramGb: number | null;
  lines: TLine[];
}

interface FinishedModel<TLine> {
  key: string;
  type: ProductType;
  brand: string;
  name: string;
  platform: PhonePlatform | null;
  iconKind: CatalogIconKind;
  variations: FinishedVariation<TLine>[];
}

function finishBuckets<TLine>(
  buckets: Map<string, ModelBucket<TLine>>,
  iconFor: (bucket: ModelBucket<TLine>) => CatalogIconKind,
): FinishedModel<TLine>[] {
  const models = [...buckets.values()].map((bucket) => {
    const variations = [...bucket.variations.values()].sort(compareVariations);

    return {
      key: bucket.key,
      type: bucket.type,
      brand: bucket.brand,
      name: bucket.name,
      platform: bucket.platform,
      iconKind: iconFor(bucket),
      variations: variations.map((variation) => ({
        key: variation.key,
        headline: variation.spec.headline,
        detail: variation.spec.detail,
        storageGb: variation.spec.storageGb,
        ramGb: variation.spec.ramGb,
        lines: variation.lines,
      })),
    };
  });

  models.sort((left, right) => {
    const byName = left.name.localeCompare(right.name, 'pt-BR');

    if (byName !== 0) {
      return byName;
    }

    return left.brand.localeCompare(right.brand, 'pt-BR');
  });

  return models;
}

export function groupCatalog(products: readonly CatalogProduct[]): CatalogModel[] {
  const buckets = new Map<string, ModelBucket<CatalogProduct>>();

  for (const product of products) {
    absorb(buckets, product, product);
  }

  return finishBuckets(buckets, iconFromBucket).map((model) => ({
    key: model.key,
    type: model.type,
    platform: model.platform,
    brand: model.brand,
    name: model.name,
    iconKind: model.iconKind,
    variations: model.variations.flatMap((variation) => {
      const product = variation.lines[0];

      if (!product) {
        return [];
      }

      return [
        {
          product,
          headline: variation.headline,
          detail: variation.detail,
          storageGb: variation.storageGb,
          ramGb: variation.ramGb,
        },
      ];
    }),
  }));
}

export function modelsByType(models: readonly CatalogModel[]): ModelSection[] {
  return catalogTabsFor(models).flatMap((type) => {
    const ofType = models.filter((model) => model.type === type);

    if (ofType.length === 0) {
      return [];
    }

    return [{ type, models: ofType }];
  });
}

export function groupPhoneStock(
  phones: readonly PhoneStockItem[],
): StockModel<PhoneStockItem>[] {
  const buckets = new Map<string, ModelBucket<PhoneStockItem>>();

  for (const phone of phones) {
    absorb(buckets, phone, {
      id: phone.product.id,
      type: 'PHONE',
      platform: phone.product.platform,
      billingInterval: null,
      brand: phone.product.brand,
      name: phone.product.name,
      configuration: phone.product.configuration,
    });
  }

  return finishBuckets(buckets, () => 'phone').map((model) => ({
    key: model.key,
    brand: model.brand,
    name: model.name,
    platform: model.platform,
    iconKind: model.iconKind,
    variations: model.variations.map((variation) => ({
      key: variation.key,
      headline: variation.headline,
      detail: variation.detail,
      lines: variation.lines,
    })),
  }));
}

export function groupBalanceStock(
  balances: readonly StockBalanceItem[],
): StockModel<StockBalanceItem>[] {
  const buckets = new Map<string, ModelBucket<StockBalanceItem>>();

  for (const balance of balances) {
    absorb(buckets, balance, {
      id: balance.product.id,
      type: balance.product.type,
      platform: null,
      billingInterval: null,
      brand: balance.product.brand,
      name: balance.product.name,
      configuration: balance.product.configuration,
    });
  }

  return finishBuckets(buckets, iconFromBucket).map((model) => ({
    key: model.key,
    brand: model.brand,
    name: model.name,
    platform: model.platform,
    iconKind: model.iconKind,
    variations: model.variations.map((variation) => ({
      key: variation.key,
      headline: variation.headline,
      detail: variation.detail,
      lines: variation.lines,
    })),
  }));
}

export function selectedVariation(
  model: CatalogModel | null,
  variationId: string,
): CatalogProduct | null {
  if (!model) {
    return null;
  }

  if (model.variations.length === 1) {
    return model.variations[0]?.product ?? null;
  }

  return (
    model.variations.find((variation) => variation.product.id === variationId)
      ?.product ?? null
  );
}
