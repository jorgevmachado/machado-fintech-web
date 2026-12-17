import { DateVO } from '@fintech/shared';

import { TransactionSeries } from '../../schemas';
import { toAccount, toCreditCard, toSubcategory } from '../../../shared/nested';

import type { TransactionSeriesApiData } from './types';

/** ApiData → domínio. Exportado porque a ocorrência aninhada (`transaction_serie`) reusa. */
export function transactionSeriesApiDataToDomain(data: TransactionSeriesApiData): TransactionSeries {
  return TransactionSeries.tryCreate({
    id: data.id,
    kind: data.kind,
    name: data.name,
    note: data.note,
    value: Number(data.value),
    month: data.month,
    account: toAccount(data.account),
    week_day: data.week_day,
    end_date: DateVO.format.dateStringToDate(data.end_date),
    direction: data.direction,
    start_date: DateVO.format.dateStringToDate(data.start_date) as Date,
    credit_card: data.credit_card ? toCreditCard(data.credit_card) : undefined,
    subcategory: data.subcategory ? toSubcategory(data.subcategory) : undefined,
    day_of_month: data.day_of_month,
    installments: data.installments,
    frequency_unit: data.frequency_unit,
    frequency_interval: data.frequency_interval,
    createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
  });
}