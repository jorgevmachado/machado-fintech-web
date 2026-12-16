import { DateVO } from '@fintech/shared';

import { ScheduledTransaction } from '../../schemas';
import { toAccount, toCreditCard, toSubcategory } from '../../../shared/nested';
import { transactionSeriesApiDataToDomain } from '../../../transaction-series/services/api/converter';

import type { ScheduledTransactionApiData } from './types';

export function scheduledTransactionApiDataToDomain(
  data: ScheduledTransactionApiData,
): ScheduledTransaction {
  return ScheduledTransaction.tryCreate({
    id: data.id,
    name: data.name,
    note: data.note,
    value: Number(data.value),
    status: data.status,
    account: toAccount(data.account),
    direction: data.direction,
    credit_card: data.credit_card ? toCreditCard(data.credit_card) : undefined,
    subcategory: data.subcategory ? toSubcategory(data.subcategory) : undefined,
    settled_on: DateVO.format.dateStringToDate(data.settled_on),
    expected_on: DateVO.format.dateStringToDate(data.expected_on) as Date,
    occurrence_on: DateVO.format.dateStringToDate(data.occurrence_on) as Date,
    occurrence_index: data.occurrence_index,
    transaction_serie: transactionSeriesApiDataToDomain(data.transaction_serie),
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  });
}