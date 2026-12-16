import { DateVO, NumberVO } from '@fintech/shared';

import { Receipt, ReceiptData } from '../../schemas';
import { ReceiptFieldStatusMap } from '../../enum';

import type { TReceiptData, TReceiptDataApiData, TReceiptDataField } from '../../schemas';
import type { ReceiptApiData } from './types';

/** Converte um decimal serializado como string (`"1850.00"`) em `number`. */
export function parseAmount(
  value: number | string | null | undefined,
  field: string,
): number | undefined {
  if (value == null || value === '') {
    return undefined;
  }

  const result = NumberVO.tryCreate(value);
  if (result.isFailure) {
    throw new Error(`Invalid receipt ${field}: ${value}`);
  }

  return result.instance.value;
}

/** `Date` → `YYYY-MM-DD`, o único formato aceito nos campos de data do recibo. */
export function toDateString(
  value: Date | null | undefined,
  field: string,
): string | undefined {
  if (value == null) {
    return undefined;
  }

  const result = DateVO.format.dateToDateString(value);
  if (!result) {
    throw new Error(`Invalid receipt ${field}: ${value}`);
  }

  return result;
}

export function toDateOnly(
  value: string | null | undefined,
  field: string,
): Date | undefined {
  if (value == null || value === '') {
    return undefined;
  }

  const date = DateVO.format.dateStringToDate(value);
  if (!date) {
    throw new Error(`Invalid receipt ${field}: ${value}`);
  }

  return date;
}

/** Aplica o conversor só quando há valor, preservando o `status` da extração. */
export function mapField<TInput, TOutput>(
  field: TReceiptDataField<TInput>,
  mapper: (value: NonNullable<TInput>) => TOutput | undefined,
): TReceiptDataField<TOutput> {
  const { value, ...properties } = field;

  return {
    ...properties,
    value: value == null ? undefined : mapper(value),
  };
}

/** Item de `objToReceiptData`: sem `status` de origem, o `value` decide o status. */
export function mapFieldObject<TOutput>(
  field: string,
  data: Record<string, string>,
  mapper: (value: NonNullable<string>) => TOutput | undefined,
): TReceiptDataField<TOutput> {
  const rawValue = data[field];
  const value = rawValue == null ? undefined : mapper(rawValue);

  return {
    value,
    status: value ? ReceiptFieldStatusMap.FOUND : ReceiptFieldStatusMap.NOT_FOUND,
  };
}

/**
 * `data` do recibo: `{ campo: { value, status } }`. As datas vêm como string e
 * viram `Date`; os decimais vêm como string e viram `number`.
 */
export function toReceiptData(data: TReceiptDataApiData): TReceiptData {
  return {
    fine: mapField(data.fine, (value) => parseAmount(value, 'fine')),
    payer: mapField(data.payer, (value) => value),
    barcode: mapField(data.barcode, (value) => value),
    due_date: mapField(data.due_date, (value) => toDateOnly(value, 'due_date')),
    discount: mapField(data.discount, (value) => parseAmount(value, 'discount')),
    category: mapField(data.category, (value) => value),
    interest: mapField(data.interest, (value) => parseAmount(value, 'interest')),
    description: mapField(data.description, (value) => value),
    paid_amount: mapField(data.paid_amount, (value) => parseAmount(value, 'paid_amount')),
    beneficiary: mapField(data.beneficiary, (value) => value),
    payment_date: mapField(data.payment_date, (value) => toDateOnly(value, 'payment_date')),
    total_charges: mapField(data.total_charges, (value) => parseAmount(value, 'total_charges')),
    authentication: mapField(data.authentication, (value) => value),
    transaction_id: mapField(data.transaction_id, (value) => value),
    effective_payer: mapField(data.effective_payer, (value) => value),
    document_amount: mapField(
      data.document_amount,
      (value) => parseAmount(value, 'document_amount'),
    ),
    source_institution: mapField(data.source_institution, (value) => value),
    destination_institution: mapField(data.destination_institution, (value) => value),
  };
}

/** `ReceiptData` → payload cru, usado ao reaproveitar a extração como form. */
export function receiptDataToApiData(data: ReceiptData): TReceiptDataApiData {
  return {
    fine: mapField(data.fine, (value) => parseAmount(value, 'fine')),
    payer: mapField(data.payer, (value) => value),
    barcode: mapField(data.barcode, (value) => value),
    due_date: mapField<Date, string>(data.due_date, (value) => toDateString(value, 'due_date')),
    discount: mapField(data.discount, (value) => parseAmount(value, 'discount')),
    category: mapField(data.category, (value) => value),
    interest: mapField(data.interest, (value) => parseAmount(value, 'interest')),
    description: mapField(data.description, (value) => value),
    paid_amount: mapField(data.paid_amount, (value) => parseAmount(value, 'paid_amount')),
    beneficiary: mapField(data.beneficiary, (value) => value),
    payment_date: mapField<Date, string>(
      data.payment_date,
      (value) => toDateString(value, 'payment_date'),
    ),
    total_charges: mapField(data.total_charges, (value) => parseAmount(value, 'total_charges')),
    authentication: mapField(data.authentication, (value) => value),
    transaction_id: mapField(data.transaction_id, (value) => value),
    effective_payer: mapField(data.effective_payer, (value) => value),
    document_amount: mapField(
      data.document_amount,
      (value) => parseAmount(value, 'document_amount'),
    ),
    source_institution: mapField(data.source_institution, (value) => value),
    destination_institution: mapField(data.destination_institution, (value) => value),
  };
}

/** Extração crua do formulário (`Record<string, string>`) → `ReceiptData`. */
export function objToReceiptData(data: Record<string, string>): ReceiptData {
  return ReceiptData.tryCreate({
    fine: mapFieldObject('fine', data, (value) => parseAmount(value, 'fine')),
    payer: mapFieldObject('payer', data, (value) => value),
    barcode: mapFieldObject('barcode', data, (value) => value),
    due_date: mapFieldObject('due_date', data, (value) => toDateOnly(value, 'due_date')),
    discount: mapFieldObject('discount', data, (value) => parseAmount(value, 'discount')),
    category: mapFieldObject('category', data, (value) => value),
    interest: mapFieldObject('interest', data, (value) => parseAmount(value, 'interest')),
    description: mapFieldObject('description', data, (value) => value),
    paid_amount: mapFieldObject('paid_amount', data, (value) => parseAmount(value, 'paid_amount')),
    beneficiary: mapFieldObject('beneficiary', data, (value) => value),
    payment_date: mapFieldObject('payment_date', data, (value) => toDateOnly(value, 'payment_date')),
    total_charges: mapFieldObject('total_charges', data, (value) => parseAmount(value, 'total_charges')),
    authentication: mapFieldObject('authentication', data, (value) => value),
    transaction_id: mapFieldObject('transaction_id', data, (value) => value),
    effective_payer: mapFieldObject('effective_payer', data, (value) => value),
    document_amount: mapFieldObject(
      'document_amount',
      data,
      (value) => parseAmount(value, 'document_amount'),
    ),
    source_institution: mapFieldObject('source_institution', data, (value) => value),
    destination_institution: mapFieldObject('destination_institution', data, (value) => value),
  });
}

/**
 * ApiData → domínio. Exportado porque o pagamento carrega o recibo aninhado e
 * precisa da mesma conversão, com o `data` extraído quando ele vier.
 */
export function receiptApiDataToDomain(data: ReceiptApiData): Receipt {
  return Receipt.tryCreate({
    id: data.id,
    data: data.data ? toReceiptData(data.data) : undefined,
    status: data.status,
    file_name: data.file_name,
    file_type: data.file_type,
    file_size: data.file_size,
    created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
  });
}
