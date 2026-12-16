import type { TAccount } from '@/src/modules/account/schemas';
import type { TCreditCard } from '@/src/modules/credit-card';
import type { TSubCategory } from '@/src/modules/category';

import type {
  TransactionDirectionEnum,
  TransactionStatusEnum,
} from '../../transaction';
import type { TTransactionSeries, TransactionKindEnum } from '../../transaction-series';

import type { StatementSourceEnum } from '../enum';

export type TStatement = {
  id: string;
  name: string;
  note?: string;
  value: number;
  source: StatementSourceEnum;
  status: TransactionStatusEnum;
  account: TAccount;
  direction: TransactionDirectionEnum;
  settled_on?: Date;
  credit_card?: TCreditCard;
  subcategory?: TSubCategory;
  subcategory_name?: string;
  expected_on: Date;
  series_name?: string;
  series_kind?: TransactionKindEnum;
  installments?: number;
  occurrence_on?: Date;
  category_id?: string;
  category_name?: string;
  occurrence_index?: number;
  transaction_serie?: TTransactionSeries;
}
