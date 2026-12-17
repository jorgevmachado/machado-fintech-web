import type { TBaseFilter } from '@fintech/ui';

import type { AccountApiData } from '@/src/modules/account/services/api/types';
import type { CreditCardApiData } from '@/src/modules/credit-card/services/api/types';
import type { TSubcategoryApiData } from '@/src/modules/category';
import type { PaymentApiData } from '@/src/modules/receipts/payment';

import type { TransactionDirectionEnum, TransactionStatusEnum } from '../../enum';

export type TransactionApiData = {
  id: string;
  name: string;
  note?: string;
  /** The API serialises the monetary `Decimal` as a string. */
  value: number | string;
  status: TransactionStatusEnum;
  account: AccountApiData;
  direction: TransactionDirectionEnum;
  credit_card?: CreditCardApiData;
  subcategory?: TSubcategoryApiData;
  receipt_payment?: PaymentApiData;
  settled_on?: string;
  expected_on: string;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
}

export type TransactionFilterApiData = TBaseFilter & {
  name?: string;
  status?: TransactionStatusEnum;
  direction?: TransactionDirectionEnum;
}

export type TransactionPersistApiData = {
  name: string;
  note?: string;
  value: number;
  status?: TransactionStatusEnum;
  account_id: string;
  direction: TransactionDirectionEnum;
  credit_card_id?: string;
  subcategory_id?: string;
  settled_on?: string;
  expected_on: string;
}