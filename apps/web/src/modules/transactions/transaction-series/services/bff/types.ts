import type { TBaseFilter } from '@fintech/ui';

import type { TAccount } from '@/src/modules/account/schemas';
import type { TCreditCard } from '@/src/modules/credit-card';
import type { TSubCategory } from '@/src/modules/category';

import type { TransactionDirectionEnum } from '../../../transaction/enum';
import type { TransactionFrequencyUnitEnum, TransactionKindEnum } from '../../enum';

export type TTransactionSeriesFilter = TBaseFilter & {
  name?: string;
  kind?: TransactionKindEnum;
  direction?: TransactionDirectionEnum;
  frequency_unit?: TransactionFrequencyUnitEnum;
}

export type TTransactionSeriesPersist = {
  id?: string;
  kind: TransactionKindEnum;
  name: string;
  note?: string;
  value: number;
  month?: number;
  account: TAccount;
  week_day?: number;
  end_date?: Date;
  direction: TransactionDirectionEnum;
  start_date: Date;
  credit_card?: TCreditCard;
  subcategory?: TSubCategory;
  day_of_month?: number;
  installments?: number;
  frequency_unit: TransactionFrequencyUnitEnum;
  frequency_interval: number;
}