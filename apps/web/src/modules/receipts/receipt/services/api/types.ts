import type { TBaseFilter } from '@fintech/ui';

import type { TransactionDirectionEnum } from '@/src/modules/transactions/transaction/enum';
import type { TransactionFrequencyUnitEnum } from '@/src/modules/transactions/transaction-series/enum';
import type {
  ScheduledTransactionApiData,
  TransactionApiData,
  TransactionSeriesApiData,
} from '@/src/modules/transactions';
import type { PaymentApiData } from '../../../payment/services/api/types';

import type {
  ReceiptProcessingStatusEnum,
  ReceiptTransactionKindEnum,
} from '../../enum';
import type { TReceiptDataApiData } from '../../schemas';

/** O recibo como o backend devolve: snake_case e datas em string. */
export type ReceiptApiData = Omit<
  TReceiptApiDataFields,
  'created_at' | 'updated_at' | 'data'
> & {
  id: string;
  created_at: string;
  updated_at?: string | null;
  data?: TReceiptDataApiData;
};

type TReceiptApiDataFields = {
  id: string;
  data?: TReceiptDataApiData;
  status: ReceiptProcessingStatusEnum;
  file_name: string;
  file_type: string;
  file_size: string;
  created_at: string;
  updated_at?: string | null;
};

export type ReceiptFilterApiData = TBaseFilter;

export type ReceiptPersistApiData = {
  id: string;
  fine?: number;
  payer?: string;
  barcode?: string;
  due_date?: string;
  subcategory_id: string;
  discount?: number;
  interest?: number;
  beneficiary: string;
  description?: string;
  paid_amount: number;
  payment_date?: string;
  total_charges?: number;
  authentication?: string;
  transaction_id?: string;
  effective_payer?: string;
  document_amount?: number;
  source_institution: string;
  destination_institution?: string;
};

export type ReceiptConfirmApiData = ReceiptPersistApiData & {
  overwrite?: boolean;
  name: string;
  account_id: string;
  direction?: TransactionDirectionEnum;
  expected_on?: string;
  credit_card_id?: string;
  note?: string;
  transaction_kind?: ReceiptTransactionKindEnum;
  installment_index?: number;
  installments_total?: number;
  frequency_unit?: TransactionFrequencyUnitEnum;
  frequency_interval?: number;
};

/**
 * Envelope devolvido pelo confirm: pagamento mais o lançamento criado.
 *
 * O `payment` vem de `../../payment` por `import type`: o `payment` já importa
 * `TReceipt` daqui, então a referência é circular — mas só em tempo de tipo, o
 * que o compilador resolve sem criar ciclo de módulo em runtime.
 */
export type ReceiptConfirmResultApiData = {
  payment: PaymentApiData;
  transaction?: TransactionApiData | null;
  series?: TransactionSeriesApiData | null;
  occurrence?: ScheduledTransactionApiData | null;
};

export type ReceiptBatchApiData = {
  total: number;
  items: Array<ReceiptUploadApiData>;
  failed: number;
  received: number;
  processed: number;
  processing: number;
};

export type ReceiptUploadApiData = Omit<ReceiptApiData, 'file_name' | 'file_type'> & {
  errors: Array<{ field: string; status: string }>;
  file_name?: string;
  file_type?: string;
  error_message?: string;
};
