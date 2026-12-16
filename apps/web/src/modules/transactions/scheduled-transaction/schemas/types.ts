import type { TTransaction } from '../../transaction';
import type { TTransactionSeries } from '../../transaction-series';

export type TScheduledTransaction = TTransaction & {
  occurrence_on: Date;
  occurrence_index: number;
  transaction_serie: TTransactionSeries;
}
