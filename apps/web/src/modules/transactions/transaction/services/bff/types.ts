import type { TBaseFilter } from '@fintech/ui';

import type { TAccount } from '@/src/modules/account/schemas';
import type { TCreditCard } from '@/src/modules/credit-card';
import type { TSubCategory } from '@/src/modules/category';
import type { TPayment } from '@/src/modules/receipts/payment';

import type { TransactionDirectionEnum, TransactionStatusEnum } from '../../enum';

export type TTransactionFilter = TBaseFilter & {
  name?: string;
  status?: TransactionStatusEnum;
  direction?: TransactionDirectionEnum;
}

export type TTransactionPersist = {
  id?: string;
  name: string;
  note?: string;
  value: number;
  status?: TransactionStatusEnum;
  account: TAccount;
  direction: TransactionDirectionEnum;
  credit_card?: TCreditCard;
  subcategory?: TSubCategory;
  settled_on?: Date;
  expected_on: Date;
  receipt_payment?: TPayment;
}