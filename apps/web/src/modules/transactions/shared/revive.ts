import { DateVO } from '@fintech/shared';

import type { TAccount } from '@/src/modules/account/schemas';
import type { TCreditCard } from '@/src/modules/credit-card';
import type { TSubCategory } from '@/src/modules/category';
import type { TTransactionSeries } from '../transaction-series/schemas';

/**
 * O BFF devolve a interface de domínio serializada: camelCase, mas todo `Date`
 * virou string ISO. Estas funções desfazem só isso, para o cliente voltar a ter
 * `Date` de verdade — sem elas, `Intl.DateTimeFormat.format(string)` estoura e
 * `Schema.validateDefaultSchemaDate` recusa o recurso aninhado.
 */

/** `2026-01-01T00:00:00.000Z` ou `2026-01-01` → `Date` à meia-noite UTC. */
export function reviveDateOnly(value?: string | Date | null): Date | undefined {
  if (value instanceof Date) {
    return value;
  }
  if (!value) {
    return undefined;
  }

  return DateVO.format.dateStringToDate(value.slice(0, 10));
}

/** Timestamp ISO com hora → `Date`. */
export function reviveDateTime(value?: string | Date | null): Date | undefined {
  if (value instanceof Date) {
    return value;
  }
  if (!value) {
    return undefined;
  }

  return DateVO.format.dateTimeStringToDate(value);
}

/** `createdAt` obrigatório: o schema não aceita `undefined` e a API sempre manda. */
export function reviveRequiredDateTime(value?: string | Date | null): Date {
  return reviveDateTime(value) as Date;
}

/** Conta aninhada: `createdAt`/`updatedAt`/`deletedAt` em camelCase. */
export function reviveAccount(account: TAccount): TAccount {
  return {
    ...account,
    createdAt: reviveRequiredDateTime(account.createdAt),
    updatedAt: reviveDateTime(account.updatedAt),
    deletedAt: reviveDateTime(account.deletedAt),
  };
}

/** Cartão aninhado: mesmas chaves em camelCase da conta. */
export function reviveCreditCard(creditCard: TCreditCard): TCreditCard {
  return {
    ...creditCard,
    createdAt: reviveRequiredDateTime(creditCard.createdAt),
    updatedAt: reviveDateTime(creditCard.updatedAt),
    deletedAt: reviveDateTime(creditCard.deletedAt),
  };
}

/** Subcategoria ainda usa `created_at`/`updated_at` — é o domínio dela. */
export function reviveSubcategory(subcategory: TSubCategory): TSubCategory {
  return {
    ...subcategory,
    created_at: reviveRequiredDateTime(subcategory.created_at),
    updated_at: reviveDateTime(subcategory.updated_at),
  };
}

/** Série aninhada: `start_date`/`end_date` são date-only, o resto timestamp. */
export function reviveSeries(series: TTransactionSeries): TTransactionSeries {
  return {
    ...series,
    account: reviveAccount(series.account),
    credit_card: series.credit_card ? reviveCreditCard(series.credit_card) : undefined,
    subcategory: series.subcategory ? reviveSubcategory(series.subcategory) : undefined,
    start_date: reviveDateOnly(series.start_date) as Date,
    end_date: reviveDateOnly(series.end_date),
    createdAt: reviveRequiredDateTime(series.createdAt),
    updatedAt: reviveDateTime(series.updatedAt),
    deletedAt: reviveDateTime(series.deletedAt),
  };
}