import { invalidImeiMessage } from '@myrophone/shared';

const messages: Record<string, string> = {
  PLATFORM_REQUIRED: 'Aparelho precisa de plataforma: Android ou iPhone.',
  PLATFORM_NOT_ALLOWED: 'Só aparelho tem plataforma.',
  BILLING_INTERVAL_REQUIRED:
    'Assinatura precisa da forma: semanal, a cada 14 dias, mensal ou anual.',
  BILLING_INTERVAL_NOT_ALLOWED: 'Só assinatura tem forma de período.',
  SUBSCRIPTION_NOT_STOCKED: 'Assinatura não entra no estoque.',
  PRODUCT_NOT_FOUND: 'Este produto não existe nesta empresa.',
  PRODUCT_INACTIVE: 'Produto inativo não recebe estoque. Reative o cadastro.',
  PRODUCT_TYPE_LOCKED:
    'Este produto já tem estoque. Desative em vez de mudar o tipo.',
  IMEI_INVALID: invalidImeiMessage,
  IMEI_DUPLICATE: 'Este IMEI foi informado mais de uma vez.',
  IMEI_ALREADY_REGISTERED: 'Este IMEI já está cadastrado nesta empresa.',
  RECEIPT_MISMATCH: 'A entrada não combina com o tipo do produto.',
  INVALID_RECEIVED_AT: 'Informe a data de chegada.',
  VALIDATION_ERROR: 'Revise os campos e tente de novo.',
  FORBIDDEN: 'Você não tem permissão para esta ação.',
  NO_ACTIVE_TENANT: 'Escolha uma empresa antes de continuar.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre de novo.',
};

export function catalogErrorMessage(code: string): string {
  return messages[code] ?? 'Não foi possível concluir. Tente de novo.';
}
