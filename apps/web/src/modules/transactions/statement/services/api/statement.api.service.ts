import { DateVO, HttpClient, Result, type TCrudList } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { Statement, statementEntryKey } from '../../schemas';
import { toAccount, toCreditCard, toSubcategory } from '../../../shared/nested';
import { transactionSeriesApiDataToDomain } from '../../../transaction-series/services/api/converter';

import type { StatementApiData, StatementFilterApiData } from './types';

/**
 * O extrato é só leitura: `GET /transactions/statement` devolve o período inteiro
 * num array, sem paginação. Por isso `fetchList` é sobrescrito — o do
 * `BaseApiService` assume `{ items, meta }`.
 */
export class StatementApiService extends BaseApiService<StatementApiData, Statement, never> {
  constructor() {
    super('transactions/statement');
  }

  protected toData(data: StatementApiData): Statement {
    return Statement.tryCreate({
      id: statementEntryKey({
        id: data.id ?? '',
        seriesId: data.transaction_serie?.id,
        occurrence_index: data.occurrence_index,
      }),
      name: data.name,
      note: data.note,
      value: Number(data.value),
      source: data.source,
      status: data.status,
      account: toAccount(data.account),
      direction: data.direction,
      settled_on: DateVO.format.dateStringToDate(data.settled_on),
      credit_card: data.credit_card ? toCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? toSubcategory(data.subcategory) : undefined,
      subcategory_name: data.subcategory_name,
      expected_on: DateVO.format.dateStringToDate(data.expected_on) as Date,
      series_name: data.series_name,
      series_kind: data.series_kind,
      installments: data.installments,
      occurrence_on: DateVO.format.dateStringToDate(data.occurrence_on),
      category_id: data.category_id,
      category_name: data.category_name,
      occurrence_index: data.occurrence_index,
      transaction_serie: data.transaction_serie
        ? transactionSeriesApiDataToDomain(data.transaction_serie)
        : undefined,
    });
  }

  protected toFilterApiData(params: Record<string, string>): StatementFilterApiData {
    const start_date = this.getFilterField(params, 'start_date');
    const end_date = this.getFilterField(params, 'end_date');
    if (!start_date && !end_date) {
      throw new ServiceValidationError('At least one of start_date or end_date must be provided.');
    }

    const search = this.getFilterField(params, 'search');
    const status = this.getFilterField(params, 'status');
    const account_id = this.getFilterField(params, 'account_id');
    const direction = this.getFilterField(params, 'direction');
    const credit_card_id = this.getFilterField(params, 'credit_card_id');
    const subcategory_id = this.getFilterField(params, 'subcategory_id');
    const only_credit_card = this.getFilterField(params, 'only_credit_card');

    return {
      start_date: start_date as string,
      end_date: end_date as string,
      ...(search ? { search } : {}),
      ...(status ? { status: status as StatementFilterApiData['status'] } : {}),
      ...(account_id ? { account_id } : {}),
      ...(direction ? { direction: direction as StatementFilterApiData['direction'] } : {}),
      ...(credit_card_id ? { credit_card_id } : {}),
      ...(subcategory_id ? { subcategory_id } : {}),
      ...(only_credit_card ? { only_credit_card: only_credit_card === 'true' } : {}),
    };
  }

  public async fetchList(
    token: string,
    searchParams: URLSearchParams,
  ): Promise<Result<Array<Statement>>> {
    const params = this.parseStatementFilterQuery(searchParams);
    const filters = this.toFilterApiData(params);

    const response = await HttpClient.get<Array<StatementApiData>>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: { params: { ...filters }, token },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => response.instance.map((item) => this.toData(item)));
  }

  /** Allowlist do extrato: o parser genérico do `BaseApiService` é fechado demais. */
  private parseStatementFilterQuery(searchParams: URLSearchParams): Record<string, string> {
    const allowed = new Set([
      'page',
      'limit',
      'order_by',
      'clean_cache',
      'with_deleted',
      'search',
      'status',
      'end_date',
      'start_date',
      'account_id',
      'direction',
      'credit_card_id',
      'subcategory_id',
      'only_credit_card',
    ]);
    const params: Record<string, string> = {};
    searchParams.forEach((value, field) => {
      if (!allowed.has(field)) {
        throw new ServiceValidationError(`Unsupported query parameter: ${field}.`);
      }
      params[field] = value;
    });
    return params;
  }
}

export const statementApiService = new StatementApiService();

export type { TCrudList };