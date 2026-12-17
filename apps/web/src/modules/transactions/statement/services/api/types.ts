import type { TBaseFilter } from '@fintech/ui';

import type { AccountApiData } from '@/src/modules/account/services/api/types';
import type { CreditCardApiData } from '@/src/modules/credit-card/services/api/types';
import type { TSubcategoryApiData } from '@/src/modules/category';

import type { TransactionDirectionEnum, TransactionStatusEnum } from '../../../transaction/enum';
import type { TransactionSeriesApiData } from '../../../transaction-series/services/api/types';
import type { TransactionKindEnum } from '../../../transaction-series/enum';
import type { StatementSourceEnum } from '../../enum';

export type StatementApiData = {
  /** Absent on projected occurrences: they only exist while the series generates them. */
  id?: string | null;
  name: string;
  note?: string;
  /** The API serialises the monetary `Decimal` as a string. */
  value: number | string;
  source: StatementSourceEnum;
  status: TransactionStatusEnum;
  account: AccountApiData;
  direction: TransactionDirectionEnum;
  settled_on?: string;
  credit_card?: CreditCardApiData;
  subcategory?: TSubcategoryApiData;
  subcategory_name?: string;
  expected_on: string;
  series_name?: string;
  series_kind?: TransactionKindEnum;
  installments?: number;
  occurrence_on?: string;
  category_id?: string;
  category_name?: string;
  occurrence_index?: number;
  transaction_serie?: TransactionSeriesApiData;
}

export type StatementFilterApiData = TBaseFilter & {
  search?: string;
  status?: TransactionStatusEnum;
  end_date: string;
  start_date: string;
  account_id?: string;
  direction?: TransactionDirectionEnum;
  credit_card_id?: string;
  subcategory_id?: string;
  only_credit_card?: boolean;
}