export const productTypes = [
  'PHONE',
  'ACCESSORY',
  'PART',
  'SUBSCRIPTION',
  'OTHER',
] as const;
export type ProductType = (typeof productTypes)[number];
export type PhonePlatform = 'ANDROID' | 'IPHONE';

export const billingIntervals = [
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'YEARLY',
] as const;
export type BillingInterval = (typeof billingIntervals)[number];

export const productTypeLabels: Record<ProductType, string> = {
  PHONE: 'Aparelho',
  ACCESSORY: 'Acessório',
  PART: 'Peça',
  SUBSCRIPTION: 'Assinatura',
  OTHER: 'Outro',
};

export const catalogTabLabels: Record<ProductType, string> = {
  PHONE: 'Aparelhos',
  ACCESSORY: 'Acessórios',
  PART: 'Peças',
  SUBSCRIPTION: 'Assinaturas',
  OTHER: 'Outros',
};

export const billingIntervalLabels: Record<BillingInterval, string> = {
  WEEKLY: 'Semanal',
  BIWEEKLY: 'A cada 14 dias',
  MONTHLY: 'Mensal',
  YEARLY: 'Anual',
};

export const platformLabels: Record<PhonePlatform, string> = {
  ANDROID: 'Android',
  IPHONE: 'iPhone',
};

export function productKindLabel(
  type: ProductType,
  platform: PhonePlatform | null,
): string {
  if (type === 'PHONE' && platform) {
    return `${productTypeLabels.PHONE} · ${platformLabels[platform]}`;
  }

  return productTypeLabels[type];
}

const stockDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'UTC',
});

export function formatStockDate(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return stockDateFormatter.format(date);
}

export function todayInputValue(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${now.getFullYear()}-${month}-${day}`;
}
