import type { TBaseFilter } from '@fintech/ui';

import type { TransactionDirectionEnum, TransactionStatusEnum } from '../../../transaction/enum';

export type TStatementFilter = TBaseFilter & {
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