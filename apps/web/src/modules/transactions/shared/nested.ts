import { DateVO } from '@fintech/shared';

import { Account } from '@/src/modules/account';
import type { TAccount } from '@/src/modules/account/schemas';
import { CreditCard, type TCreditCard } from '@/src/modules/credit-card';
import { Subcategory, type TSubCategory, type TSubcategoryApiData } from '@/src/modules/category';
import type { TPayment } from '@/src/modules/receipts/payment';

import type { AccountApiData } from '@/src/modules/account/services/api/types';
import type { CreditCardApiData } from '@/src/modules/credit-card/services/api/types';

/**
 * Conversões dos recursos que aparecem **aninhados** nas respostas de
 * transactions/statement (account, credit_card, subcategory, payment).
 *
 * Vivem aqui — e não em `mappers/` — porque o padrão de módulo proíbe essa pasta.
 * `account` e `credit_card` já têm módulo e convertem por conta própria; os outros
 * dois ainda moram em `src/features` e usam o mapper da feature dona.
 */
export function toAccount(data: AccountApiData): TAccount {
  return Account.toInterface(Account.tryCreate({
    id: data.id,
    icon: data.icon,
    type: data.type,
    name: data.name,
    color: data.color,
    agency: data.agency,
    isActive: data.is_active,
    description: data.description,
    accountNumber: data.account_number,
    financialInstitution: data.financial_institution,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  }));
}

export function toAccountApiData(data: TAccount): AccountApiData {
  return {
    id: data.id,
    icon: data.icon,
    type: data.type,
    name: data.name,
    color: data.color,
    agency: data.agency,
    is_active: data.isActive,
    description: data.description,
    account_number: data.accountNumber,
    financial_institution: data.financialInstitution,
    created_at: data.createdAt.toISOString(),
    ...(data.updatedAt ? { updated_at: data.updatedAt.toISOString() } : {}),
    ...(data.deletedAt ? { deleted_at: data.deletedAt.toISOString() } : {}),
  };
}

function parseLimit(value: CreditCardApiData['limit']): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const limit = Number(value);
  return Number.isFinite(limit) ? limit : undefined;
}

export function toCreditCard(data: CreditCardApiData): TCreditCard {
  return CreditCard.toInterface(CreditCard.tryCreate({
    id: data.id,
    icon: data.icon,
    name: data.name,
    brand: data.brand,
    limit: parseLimit(data.limit),
    color: data.color,
    dueDay: data.due_day,
    isActive: data.is_active,
    closingDay: data.closing_day,
    description: data.description,
    lastFourDigits: data.last_four_digits,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  }));
}

export function toCreditCardApiData(data: TCreditCard): CreditCardApiData {
  return {
    id: data.id,
    icon: data.icon,
    name: data.name,
    brand: data.brand,
    limit: data.limit,
    color: data.color,
    due_day: data.dueDay,
    is_active: data.isActive,
    closing_day: data.closingDay,
    description: data.description,
    last_four_digits: data.lastFourDigits,
    created_at: data.createdAt.toISOString(),
    ...(data.updatedAt ? { updated_at: data.updatedAt.toISOString() } : {}),
    ...(data.deletedAt ? { deleted_at: data.deletedAt.toISOString() } : {}),
  };
}

export function toSubcategory(data: TSubcategoryApiData): TSubCategory {
  return Subcategory.toInterface(Subcategory.tryCreate({
    id: data.id,
    name: data.name,
    order: data.order,
    icon: data.icon ?? undefined,
    color: data.color ?? undefined,
    is_active: data.is_active,
    created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
  }));
}

export function toSubcategoryApiData(data: TSubCategory): TSubcategoryApiData {
  return {
    id: data.id,
    name: data.name,
    order: data.order,
    icon: data.icon,
    color: data.color,
    is_active: data.is_active,
    created_at: data.created_at.toISOString(),
    ...(data.updated_at ? { updated_at: data.updated_at.toISOString() } : {}),
  };
}

/**
 * `receipt_payment` é um payment aninhado do módulo `receipts`: a conversão
 * mora lá, junto dos outros recursos que ele também carrega (payer, receipt,
 * subcategory...). Reexportamos para o consumidor de `transactions` continuar
 * importando de um lugar só.
 */
export { toPayment } from '@/src/modules/receipts/shared/nested';
