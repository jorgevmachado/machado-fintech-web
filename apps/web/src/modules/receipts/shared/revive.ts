import { DateVO } from '@fintech/shared';

import type { TBeneficiary } from '@/src/modules/beneficiary/schemas';
import type { TInstitution } from '@/src/modules/institution/schemas';
import type { TPayer } from '@/src/modules/payer/schemas';
import type { TSubCategory } from '@/src/modules/category/schemas';

import type { TReceipt, TReceiptDataField } from '../receipt/schemas';

/**
 * O BFF devolve a interface de domínio serializada: camelCase/snake_case, mas
 * todo `Date` virou string ISO. Estas funções desfazem só isso, para o cliente
 * voltar a ter `Date` de verdade — sem elas `Intl.DateTimeFormat.format(string)`
 * estoura e `Schema.validateDefaultSchemaDate` recusa o recurso aninhado.
 *
 * Os parâmetros aceitam `Date | string` porque o tipo do domínio promete `Date`
 * mas o que chega pela rede é string: é exatamente essa diferença que o
 * `revive` corrige.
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

/** `created_at` obrigatório: o schema não aceita `undefined` e a API sempre manda. */
export function reviveRequiredDateTime(value?: string | Date | null): Date {
  return reviveDateTime(value) as Date;
}

export function revivePayer(payer: TPayer): TPayer {
  return {
    ...payer,
    createdAt: reviveRequiredDateTime(payer.createdAt),
    updatedAt: reviveDateTime(payer.updatedAt),
    deletedAt: reviveDateTime(payer.deletedAt),
  };
}

export function reviveBeneficiary(beneficiary: TBeneficiary): TBeneficiary {
  return {
    ...beneficiary,
    createdAt: reviveRequiredDateTime(beneficiary.createdAt),
    updatedAt: reviveDateTime(beneficiary.updatedAt),
    deletedAt: reviveDateTime(beneficiary.deletedAt),
  };
}

export function reviveInstitution(institution: TInstitution): TInstitution {
  return {
    ...institution,
    createdAt: reviveRequiredDateTime(institution.createdAt),
    updatedAt: reviveDateTime(institution.updatedAt),
    deletedAt: reviveDateTime(institution.deletedAt),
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

/** Campo de extração com data: o `status` vem intacto, só o `value` reidrata. */
function reviveDateField(
  field: TReceiptDataField<Date>,
): TReceiptDataField<Date> {
  return {
    ...field,
    value: reviveDateOnly(field.value),
  };
}

export function reviveReceipt(receipt: TReceipt): TReceipt {
  return {
    ...receipt,
    created_at: reviveRequiredDateTime(receipt.created_at),
    updated_at: reviveDateTime(receipt.updated_at),
    data: receipt.data
      ? {
          ...receipt.data,
          due_date: reviveDateField(receipt.data.due_date),
          payment_date: reviveDateField(receipt.data.payment_date),
        }
      : undefined,
  };
}
