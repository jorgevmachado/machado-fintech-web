import type { TBaseFilter } from '@fintech/ui';

import type {
  ReceiptProcessingStatusEnum,
  ReceiptTransactionKindEnum,
} from '../enum';

import type {
  TReceiptData,
  TReceiptDataError,
} from './receipt-data';

/** O que o browser e o form usam: datas são `Date`, dinheiro é `number`. */
export type TReceipt = {
  id: string;
  data?: TReceiptData;
  status: ReceiptProcessingStatusEnum;
  file_name: string;
  file_type: string;
  file_size: string;
  created_at: Date;
  updated_at?: Date;
};

export type TReceiptFilter = TBaseFilter;

export type TReceiptPersist = {
  id: string;
  fine?: number;
  payer?: string;
  barcode?: string;
  due_date?: Date;
  subcategory_id: string;
  discount?: number;
  interest?: number;
  beneficiary: string;
  description?: string;
  paid_amount: number;
  payment_date?: Date;
  total_charges?: number;
  authentication?: string;
  transaction_id?: string;
  effective_payer?: string;
  document_amount?: number;
  source_institution: string;
  destination_institution?: string;
};

/**
 * Payload do confirm: os campos do recibo mais o lançamento a criar. Os campos
 * de parcelamento e de recorrência são mutuamente exclusivos na API, por isso
 * ficam opcionais aqui — o `toPersistApiData` valida a combinação.
 */
export type TReceiptConfirm = Omit<TReceiptPersist, 'id'> & {
  id?: string;
  overwrite?: boolean;
  name: string;
  account_id: string;
  direction?: string;
  expected_on?: Date;
  credit_card_id?: string;
  note?: string;
  transaction_kind?: ReceiptTransactionKindEnum;
  installment_index?: number;
  installments_total?: number;
  frequency_unit?: string;
  frequency_interval?: number;
};

/** Conflito discriminado do confirm: só `OCCURRENCE_EXISTS` aceita sobrescrita. */
export type TReceiptConfirmConflictType =
  | 'SERIES_EXISTS'
  | 'OCCURRENCE_EXISTS'
  | 'RECEIPT_ALREADY_PROCESSED';

export type TReceiptConfirmConflict = {
  type: TReceiptConfirmConflictType;
  existing?: Record<string, unknown> | null;
  occurrence?: Record<string, unknown> | null;
};

export type TReceiptUpload = Omit<TReceipt, 'file_name' | 'file_type'> & {
  errors: Array<TReceiptDataError>;
  file_name?: string;
  file_type?: string;
  error_message?: string;
};

export type TReceiptBatch = {
  total: number;
  items: Array<TReceiptUpload>;
  failed: number;
  received: number;
  processed: number;
  processing: number;
};
