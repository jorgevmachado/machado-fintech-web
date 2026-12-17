import { DateVO, HttpClient, Result, type TCrudList } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { ScheduledTransaction } from '../../schemas';
import {
  reviveAccount,
  reviveCreditCard,
  reviveDateOnly,
  reviveDateTime,
  reviveRequiredDateTime,
  reviveSeries,
  reviveSubcategory,
} from '../../../shared/revive';

import type { TScheduledTransactionFilter, TScheduledTransactionPersist } from './types';

/**
 * Ocorrências não têm rota própria no BFF: tudo pende de
 * `/api/transactions/scheduled/:seriesId`. Por isso os métodos aninhados
 * vivem aqui, sobre o `baseUrl` `/api` herdado do `BaseBffService`.
 */
export class ScheduledTransactionBffService extends BaseBffService<
  ScheduledTransaction,
  Omit<TScheduledTransactionPersist, 'id'>,
  TScheduledTransactionFilter
> {
  constructor() {
    super('transactions/scheduled');
  }

  protected toFilter(filters?: TScheduledTransactionFilter): Record<string, unknown> | undefined {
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
      ...(filters.transaction_series_id
        ? { transaction_series_id: filters.transaction_series_id }
        : {}),
    };
  }

  /** A rota entrega a interface serializada; o `Date` só volta a existir aqui. */
  protected toData(data: ScheduledTransaction): ScheduledTransaction {
    return ScheduledTransaction.tryCreate({
      ...data,
      account: reviveAccount(data.account),
      credit_card: data.credit_card ? reviveCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? reviveSubcategory(data.subcategory) : undefined,
      expected_on: reviveDateOnly(data.expected_on) as Date,
      settled_on: reviveDateOnly(data.settled_on),
      occurrence_on: reviveDateOnly(data.occurrence_on) as Date,
      transaction_serie: reviveSeries(data.transaction_serie),
      createdAt: reviveRequiredDateTime(data.createdAt),
      updatedAt: reviveDateTime(data.updatedAt),
      deletedAt: reviveDateTime(data.deletedAt),
    });
  }

  public async fetchListBySeries(
    seriesId: string,
    filters?: TScheduledTransactionFilter,
  ): Promise<Result<TCrudList<ScheduledTransaction>>> {
    const response = await HttpClient.get<TCrudList<ScheduledTransaction>>({
      path: `/${this.path}/${seriesId}`,
      baseUrl: this.baseUrl,
      config: { params: this.toFilter(filters) },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toDataList(response.instance));
  }

  public async fetchOccurrence(
    seriesId: string,
    identifier: string,
  ): Promise<Result<ScheduledTransaction>> {
    const response = await HttpClient.get<ScheduledTransaction>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async createOccurrence(
    seriesId: string,
    data: Omit<TScheduledTransactionPersist, 'id'>,
  ): Promise<Result<ScheduledTransaction>> {
    const response = await HttpClient.post<ScheduledTransaction>({
      path: `/${this.path}/${seriesId}`,
      baseUrl: this.baseUrl,
      config: { body: this.toPersist(data) },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async updateOccurrence(
    seriesId: string,
    identifier: string,
    data: Omit<TScheduledTransactionPersist, 'id'>,
  ): Promise<Result<{ message: string }>> {
    return HttpClient.put<{ message: string }>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { body: this.toPersist(data) },
    });
  }

  public async deleteOccurrence(
    seriesId: string,
    identifier: string,
  ): Promise<Result<{ message: string }>> {
    return HttpClient.remove<{ message: string }>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
    });
  }

  protected toPersist(data: Omit<TScheduledTransactionPersist, 'id'>): Record<string, unknown> {
    return {
      name: data.name,
      note: data.note,
      value: data.value,
      status: data.status,
      account: data.account,
      direction: data.direction,
      credit_card: data.credit_card,
      subcategory: data.subcategory,
      settled_on: DateVO.format.dateToDateString(data.settled_on),
      expected_on: DateVO.format.dateToDateString(data.expected_on),
      occurrence_on: DateVO.format.dateToDateString(data.occurrence_on),
      occurrence_index: data.occurrence_index,
    };
  }
}

export const scheduledTransactionBffService = new ScheduledTransactionBffService();