import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { TransactionSeries } from '../../schemas';
import { TransactionDirectionMap } from '../../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../enum';
import { transactionSeriesApiDataToDomain } from './converter';
import {
  optionalNestedId,
  optionalNumber,
  requiredNestedId,
  requiredNumber,
} from '../../../shared/validation';

import type {
  TransactionSeriesApiData,
  TransactionSeriesFilterApiData,
  TransactionSeriesPersistApiData,
} from './types';

export class TransactionSeriesApiService extends BaseApiService<
  TransactionSeriesApiData,
  TransactionSeries,
  TransactionSeriesPersistApiData
> {
  protected readonly filterFields = ['name', 'kind', 'direction', 'frequency_unit'] as const;

  constructor() {
    super('transactions/series');
  }

  protected toData(data: TransactionSeriesApiData): TransactionSeries {
    return transactionSeriesApiDataToDomain(data);
  }

  protected toFilterApiData(params: Record<string, string>): TransactionSeriesFilterApiData {
    const name = this.getFilterField(params, 'name');
    const kind = this.getFilterField(params, 'kind');
    const direction = this.getFilterField(params, 'direction');
    const frequency_unit = this.getFilterField(params, 'frequency_unit');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
      ...(kind ? { kind: kind as TransactionSeriesFilterApiData['kind'] } : {}),
      ...(direction ? { direction: direction as TransactionSeriesFilterApiData['direction'] } : {}),
      ...(frequency_unit
        ? { frequency_unit: frequency_unit as TransactionSeriesFilterApiData['frequency_unit'] }
        : {}),
    };
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): TransactionSeriesPersistApiData {
    const name = this.requiredString(body, 'name');
    const note = this.optionalString(body, 'note', options);
    const value = requiredNumber(body, 'value');

    const kindValue = this.requiredString(body, 'kind');
    const kind = Object.values(TransactionKindMap).find((item) => item === kindValue);
    if (!kind) {
      throw new ServiceValidationError('kind must be a supported transaction kind.');
    }

    const month = optionalNumber(body, 'month');
    const week_day = optionalNumber(body, 'week_day');
    const day_of_month = optionalNumber(body, 'day_of_month');
    const installments = optionalNumber(body, 'installments');

    const account_id = requiredNestedId(body['account'], 'account');

    const directionValue = this.requiredString(body, 'direction');
    const direction = Object.values(TransactionDirectionMap).find((item) => item === directionValue);
    if (!direction) {
      throw new ServiceValidationError('direction must be a supported transaction direction.');
    }

    const frequencyUnitValue = this.requiredString(body, 'frequency_unit');
    const frequency_unit = Object.values(TransactionFrequencyUnitMap).find((item) => item === frequencyUnitValue);
    if (!frequency_unit) {
      throw new ServiceValidationError('frequency_unit must be a supported transaction frequency_unit.');
    }

    const frequency_interval = requiredNumber(body, 'frequency_interval');
    const credit_card_id = optionalNestedId(body['credit_card'], 'credit_card');
    const subcategory_id = optionalNestedId(body['subcategory'], 'subcategory');
    const end_date = this.optionalString(body, 'end_date', options);
    const start_date = this.requiredString(body, 'start_date');

    return {
      kind,
      name,
      ...(note === undefined ? {} : { note }),
      value,
      month,
      account_id,
      direction,
      week_day,
      ...(day_of_month === undefined ? {} : { day_of_month }),
      ...(credit_card_id === undefined ? {} : { credit_card_id }),
      ...(subcategory_id === undefined ? {} : { subcategory_id }),
      ...(end_date === undefined ? {} : { end_date }),
      start_date,
      installments,
      frequency_unit,
      frequency_interval,
    };
  }
}

export const transactionSeriesApiService = new TransactionSeriesApiService();