import type { TBaseFilter } from '@fintech/ui';

import type { AccountApiData } from '@/src/modules/account/services/api/types';
import type { CreditCardApiData } from '@/src/modules/credit-card/services/api/types';
import type { TSubcategoryApiData } from '@/src/modules/category';

import type { TransactionDirectionEnum } from '../../../transaction/enum';
import type { TransactionFrequencyUnitEnum, TransactionKindEnum } from '../../enum';

export type TransactionSeriesApiData = {
  id: string;
  kind: TransactionKindEnum;
  name: string;
  note?: string;
  /** The API serialises the monetary `Decimal` as a string. */
  value: number | string;
  month?: number;
  account: AccountApiData;
  week_day?: number;
  end_date?: string;
  direction: TransactionDirectionEnum;
  start_date: string;
  credit_card?: CreditCardApiData;
  subcategory?: TSubcategoryApiData;
  day_of_month?: number;
  installments?: number;
  frequency_unit: TransactionFrequencyUnitEnum;
  frequency_interval: number;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
}

export type TransactionSeriesFilterApiData = TBaseFilter & {
  name?: string;
  kind?: TransactionKindEnum;
  direction?: TransactionDirectionEnum;
  frequency_unit?: TransactionFrequencyUnitEnum;
}

export type TransactionSeriesPersistApiData = {
  kind: TransactionKindEnum;
  name: string;
  note?: string;
  value: number;
  month?: number;
  account_id: string;
  week_day?: number;
  end_date?: string;
  direction: TransactionDirectionEnum;
  start_date: string;
  credit_card_id?: string;
  subcategory_id?: string;
  day_of_month?: number;
  installments?: number;
  frequency_unit: TransactionFrequencyUnitEnum;
  frequency_interval: number;
}