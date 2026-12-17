import type { TTransaction } from '../../transaction/schemas';
import type { TransactionFrequencyUnitEnum, TransactionKindEnum } from '../enum';

export type TTransactionSeries = Omit<TTransaction, 'status' | 'settled_on' | 'expected_on'> & {
  kind: TransactionKindEnum;
  month?: number;
  week_day?: number;
  end_date?: Date;
  start_date: Date;
  day_of_month?: number;
  installments?: number;
  frequency_unit: TransactionFrequencyUnitEnum;
  frequency_interval: number;
}
