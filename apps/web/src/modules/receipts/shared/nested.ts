import { DateVO } from '@fintech/shared';

import { Beneficiary } from '@/src/modules/beneficiary/schemas';
import { Institution } from '@/src/modules/institution/schemas';
import { Payer } from '@/src/modules/payer/schemas';
import { Subcategory, type TSubCategory } from '@/src/modules/category/schemas';

import { Payment } from '../payment/schemas';
import { Receipt } from '../receipt/schemas';
import { parseAmount, receiptApiDataToDomain } from '../receipt/services/api/converter';

import type { BeneficiaryApiData } from '@/src/modules/beneficiary/services/api/types';
import type { InstitutionApiData } from '@/src/modules/institution/services/api/types';
import type { PayerApiData } from '@/src/modules/payer/services/api/types';
import type { TSubcategoryApiData as SubcategoryApiData } from '@/src/modules/category/schemas';
import type { PaymentApiData } from '../payment/services/api/types';
import type { ReceiptApiData } from '../receipt/services/api/types';
import type { TPayment } from '../payment/schemas';
import type { TReceipt } from '../receipt/schemas';

/**
 * Conversões dos recursos que aparecem **aninhados** nas respostas de
 * `receipts/payments`: payer, beneficiary, institution, subcategory, receipt e o
 * próprio payment (que o `transactions` também recebe aninhado em
 * `receipt_payment`).
 *
 * Vivem aqui — e não em `mappers/` — porque o padrão de módulo proíbe essa pasta.
 * `payer`, `beneficiary`, `institution` e `category` já têm módulo e expõem
 * `tryCreate`/`toInterface`; `receipt` e `payment` são deste módulo.
 */

export function toPayer(data: PayerApiData): ReturnType<typeof Payer.toInterface> {
  return Payer.toInterface(Payer.tryCreate({
    id: data.id,
    name: data.name,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  }));
}

export function toBeneficiary(data: BeneficiaryApiData): ReturnType<typeof Beneficiary.toInterface> {
  return Beneficiary.toInterface(Beneficiary.tryCreate({
    id: data.id,
    name: data.name,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  }));
}

export function toInstitution(data: InstitutionApiData): ReturnType<typeof Institution.toInterface> {
  return Institution.toInterface(Institution.tryCreate({
    id: data.id,
    name: data.name,
    name_code: data.name_code,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  }));
}

export function toSubcategory(data: SubcategoryApiData): TSubCategory {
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

/**
 * O recibo aninhado traz o `data` extraído quando a rota é a de recibo; na
 * listagem de pagamentos só vem o cabeçalho. `receiptApiDataToDomain` cobre os
 * dois casos — mantém o `data` quando existe e o omite quando não.
 */
export function toReceipt(data: ReceiptApiData): TReceipt {
  return Receipt.toInterface(receiptApiDataToDomain(data));
}

/**
 * O backend serializa o `Decimal` do pagamento como string (`"1850.00"`).
 * Reaproveita `parseAmount` do converter do recibo, que já lança em valor
 * inválido em vez de propagar `NaN` para a tela.
 */
export function toPayment(data: PaymentApiData): TPayment {
  return Payment.toInterface(Payment.tryCreate({
    id: data.id,
    amount: parseAmount(data.amount, 'amount') as number,
    payer: toPayer(data.payer),
    receipt: toReceipt(data.receipt),
    subcategory: toSubcategory(data.subcategory),
    beneficiary: toBeneficiary(data.beneficiary),
    payment_date: DateVO.format.dateStringToDate(data.payment_date) as Date,
    description: data.description,
    source_institution: toInstitution(data.source_institution),
    destination_institution: data.destination_institution
      ? toInstitution(data.destination_institution)
      : undefined,
    created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
  }));
}

