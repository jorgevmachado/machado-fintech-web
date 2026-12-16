import { Result, type TCrudList } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';
import { HttpClient } from '@fintech/shared';

import { ScheduledTransaction } from '../../schemas';
import { TransactionDirectionMap, TransactionStatusMap } from '../../../transaction/enum';

import { scheduledTransactionApiDataToDomain } from './converter';
import { optionalNestedId, requiredNestedId, requiredNumber } from '../../../shared/validation';

import type {
  ScheduledTransactionApiData,
  ScheduledTransactionPersistApiData,
} from './types';

/**
 * Ocorrências vivem aninhadas sob a série: `/transactions/scheduled/:seriesId`.
 * O `BaseApiService` só monta `/${path}/${identifier}`, então os métodos aninhados
 * são implementados aqui, sobre o mesmo `HttpClient`.
 */
export class ScheduledTransactionApiService extends BaseApiService<
  ScheduledTransactionApiData,
  ScheduledTransaction,
  ScheduledTransactionPersistApiData
> {
  constructor() {
    super('transactions/scheduled');
  }

  protected toData(data: ScheduledTransactionApiData): ScheduledTransaction {
    return scheduledTransactionApiDataToDomain(data);
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): ScheduledTransactionPersistApiData {
    const name = this.requiredString(body, 'name');
    const note = this.optionalString(body, 'note', options);
    const value = requiredNumber(body, 'value');

    const statusValue = this.optionalString(body, 'status', options) ?? TransactionStatusMap.PENDING;
    const status = Object.values(TransactionStatusMap).find((item) => item === statusValue);
    if (!status) {
      throw new ServiceValidationError('status must be a supported transaction status.');
    }

    const account_id = requiredNestedId(body['account'], 'account');

    const directionValue = this.requiredString(body, 'direction');
    const direction = Object.values(TransactionDirectionMap).find((item) => item === directionValue);
    if (!direction) {
      throw new ServiceValidationError('direction must be a supported transaction direction.');
    }

    const credit_card_id = optionalNestedId(body['credit_card'], 'credit_card');
    const subcategory_id = optionalNestedId(body['subcategory'], 'subcategory');
    const settled_on = this.optionalString(body, 'settled_on', options);
    const expected_on = this.requiredString(body, 'expected_on');
    const occurrence_on = this.requiredString(body, 'occurrence_on');
    const occurrence_index = requiredNumber(body, 'occurrence_index');

    return {
      name,
      ...(note === undefined ? {} : { note }),
      value,
      status,
      account_id,
      direction,
      ...(credit_card_id === undefined ? {} : { credit_card_id }),
      ...(subcategory_id === undefined ? {} : { subcategory_id }),
      ...(settled_on === undefined ? {} : { settled_on }),
      expected_on,
      occurrence_on,
      occurrence_index,
    };
  }

  public async fetchListBySeries(
    token: string,
    seriesId: string,
    params?: Record<string, string>,
  ): Promise<Result<TCrudList<ScheduledTransaction>>> {
    const response = await HttpClient.get<TCrudList<ScheduledTransactionApiData>>({
      path: `/${this.path}/${seriesId}`,
      baseUrl: this.baseUrl,
      config: { params, token },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toDataList(response.instance));
  }

  public async fetchOccurrence(
    token: string,
    seriesId: string,
    identifier: string,
  ): Promise<Result<ScheduledTransaction>> {
    const response = await HttpClient.get<ScheduledTransactionApiData>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { token },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async createOccurrence(
    token: string,
    seriesId: string,
    data: Record<string, unknown>,
  ): Promise<Result<ScheduledTransaction>> {
    const body = this.toPersistApiData(this.mapEmptyStringsToNull(data));
    const response = await HttpClient.post<ScheduledTransactionApiData, ScheduledTransactionPersistApiData>({
      path: `/${this.path}/${seriesId}`,
      baseUrl: this.baseUrl,
      config: { body, token },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async updateOccurrence(
    token: string,
    seriesId: string,
    identifier: string,
    data: Record<string, unknown>,
  ): Promise<Result<{ message: string }>> {
    const body = this.toPersistApiData(this.mapEmptyStringsToNull(data));
    return HttpClient.put<{ message: string }, ScheduledTransactionPersistApiData>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { body, token },
    });
  }

  public async deleteOccurrence(
    token: string,
    seriesId: string,
    identifier: string,
  ): Promise<Result<{ message: string }>> {
    return HttpClient.remove<{ message: string }>({
      path: `/${this.path}/${seriesId}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { token },
    });
  }
}

export const scheduledTransactionApiService = new ScheduledTransactionApiService();