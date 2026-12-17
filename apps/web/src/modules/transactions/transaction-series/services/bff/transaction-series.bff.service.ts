import { DateVO } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { TransactionSeries } from '../../schemas';
import {
  reviveAccount,
  reviveCreditCard,
  reviveDateOnly,
  reviveDateTime,
  reviveRequiredDateTime,
  reviveSubcategory,
} from '../../../shared/revive';

import type { TTransactionSeriesFilter, TTransactionSeriesPersist } from './types';

export class TransactionSeriesBffService extends BaseBffService<
  TransactionSeries,
  Omit<TTransactionSeriesPersist, 'id'>,
  TTransactionSeriesFilter
> {
  constructor() {
    super('transactions/series');
  }

  protected toFilter(filters?: TTransactionSeriesFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }
    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
      ...(filters.name ? { name: filters.name } : {}),
      ...(filters.kind ? { kind: filters.kind } : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
      ...(filters.frequency_unit ? { frequency_unit: filters.frequency_unit } : {}),
    };
  }

  /** A rota entrega a interface serializada; o `Date` só volta a existir aqui. */
  protected toData(data: TransactionSeries): TransactionSeries {
    return TransactionSeries.tryCreate({
      ...data,
      account: reviveAccount(data.account),
      credit_card: data.credit_card ? reviveCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? reviveSubcategory(data.subcategory) : undefined,
      start_date: reviveDateOnly(data.start_date) as Date,
      end_date: reviveDateOnly(data.end_date),
      createdAt: reviveRequiredDateTime(data.createdAt),
      updatedAt: reviveDateTime(data.updatedAt),
      deletedAt: reviveDateTime(data.deletedAt),
    });
  }

  protected toPersist(data: Omit<TTransactionSeriesPersist, 'id'>): Record<string, unknown> {
    return {
      kind: data.kind,
      name: data.name,
      note: data.note,
      value: data.value,
      month: data.month,
      account: { id: data.account.id },
      week_day: data.week_day,
      end_date: DateVO.format.dateToDateString(data.end_date),
      direction: data.direction,
      start_date: DateVO.format.dateToDateString(data.start_date),
      credit_card: data.credit_card ? { id: data.credit_card.id } : undefined,
      subcategory: data.subcategory ? { id: data.subcategory.id } : undefined,
      day_of_month: data.day_of_month,
      installments: data.installments,
      frequency_unit: data.frequency_unit,
      frequency_interval: data.frequency_interval,
    };
  }
}

export const transactionSeriesBffService = new TransactionSeriesBffService();