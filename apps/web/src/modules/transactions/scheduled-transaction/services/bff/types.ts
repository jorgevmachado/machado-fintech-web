import type { TBaseFilter } from '@fintech/ui';

import type { TScheduledTransaction } from '../../schemas';
import type { TTransactionPersist } from '../../../transaction/services/bff';

/** A ocorrência persistida é a transação mais os campos da série que a projetou. */
export type TScheduledTransactionPersist = TTransactionPersist & {
  occurrence_on: Date;
  occurrence_index: number;
};

export type TScheduledTransactionFilter = TBaseFilter & {
  name?: string;
  transaction_series_id?: string;
}

export type TScheduledTransactionEntity = TScheduledTransaction;