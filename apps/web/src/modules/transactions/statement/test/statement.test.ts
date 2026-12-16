import { ServiceValidationError } from '@/src/shared/services';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../enum';
import { isSeriesOccurrence, Statement, statementEntryKey } from '../schemas';
import { statementApiService } from '../services/api';
import { statementBffService } from '../services/bff';

import type { StatementApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  isActive: true,
  createdAt,
};

const statementProps = {
  id: 'statement-1',
  name: 'Mercado',
  value: 50,
  source: StatementSourceMap.TRANSACTION,
  status: TransactionStatusMap.PENDING,
  account,
  direction: TransactionDirectionMap.OUT,
  expected_on: expectedOn,
};

const apiData: StatementApiData = {
  id: 'statement-1',
  name: 'Mercado',
  value: '50',
  source: StatementSourceMap.TRANSACTION,
  status: TransactionStatusMap.PENDING,
  account: {
    id: 'account-1',
    type: 'CHECKING',
    name: 'Conta corrente',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
};

function apiInternals() {
  return statementApiService as unknown as {
    toData: (data: StatementApiData) => Statement;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    parseStatementFilterQuery: (params: URLSearchParams) => Record<string, string>;
  };
}

function bffInternals() {
  return statementBffService as unknown as {
    toData: (data: Statement) => Statement;
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
  };
}

describe('statementEntryKey', () => {
  it('prefers the stored id', () => {
    expect(statementEntryKey({ id: 'statement-1', seriesId: 'series-1', occurrence_index: 2 }))
      .toBe('statement-1');
  });

  it('builds a synthetic key from the series and the index for a projected occurrence', () => {
    expect(statementEntryKey({ seriesId: 'series-1', occurrence_index: 2 })).toBe('series-1:2');
  });

  it('returns an empty key when there is nothing to address the entry by', () => {
    expect(statementEntryKey({})).toBe('');
    expect(statementEntryKey({ seriesId: 'series-1' })).toBe('');
  });
});

describe('isSeriesOccurrence', () => {
  it('is true for a stored occurrence and for a projected one', () => {
    expect(isSeriesOccurrence({ source: StatementSourceMap.SCHEDULED })).toBe(true);
    expect(isSeriesOccurrence({ source: StatementSourceMap.PROJECTED })).toBe(true);
  });

  it('is false for a standalone transaction', () => {
    expect(isSeriesOccurrence({ source: StatementSourceMap.TRANSACTION })).toBe(false);
  });
});

describe('Statement schema', () => {
  it('creates the entity with every field', () => {
    const statement = Statement.tryCreate(statementProps);

    expect(statement).toMatchObject({
      id: 'statement-1',
      name: 'Mercado',
      value: 50,
      status: TransactionStatusMap.PENDING,
      expected_on: expectedOn,
    });
  });

  it('round-trips the entity through toInterface', () => {
    const statement = Statement.tryCreate(statementProps);

    expect(Statement.toInterface(statement)).toMatchObject({
      id: 'statement-1',
      name: 'Mercado',
      value: 50,
      expected_on: expectedOn,
    });
  });

  it('keeps the classification and the series metadata when present', () => {
    const statement = Statement.tryCreate({
      ...statementProps,
      source: StatementSourceMap.PROJECTED,
      category_id: 'category-1',
      category_name: 'Casa',
      subcategory_name: 'Mercado',
      series_name: 'Aluguel',
      installments: 3,
      occurrence_index: 1,
    });

    expect(Statement.toInterface(statement)).toMatchObject({
      category_name: 'Casa',
      subcategory_name: 'Mercado',
      series_name: 'Aluguel',
      occurrence_index: 1,
    });
  });
});

describe('Statement API service', () => {
  it('maps the snake_case payload into the camelCase domain', () => {
    const statement = apiInternals().toData(apiData);

    expect(statement).toMatchObject({
      id: 'statement-1',
      name: 'Mercado',
      value: 50,
      source: StatementSourceMap.TRANSACTION,
    });
    expect(statement.expected_on).toEqual(expectedOn);
  });

  it('fills a synthetic id for a projected occurrence', () => {
    const statement = apiInternals().toData({
      ...apiData,
      id: undefined,
      source: StatementSourceMap.PROJECTED,
      occurrence_index: 2,
      transaction_serie: {
        id: 'series-1',
        kind: 'CLOSED',
        name: 'Aluguel',
        value: '1500',
        account: apiData.account,
        direction: TransactionDirectionMap.OUT,
        start_date: '2026-11-28',
        frequency_unit: 'MONTH',
        frequency_interval: 1,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(statement.id).toBe('series-1:2');
    expect(statement.transaction_serie?.name).toBe('Aluguel');
  });

  it('requires a period', () => {
    expect(() => apiInternals().toFilterApiData({}))
      .toThrow(ServiceValidationError);
  });

  it('forwards every declared filter', () => {
    expect(
      apiInternals().toFilterApiData({
        start_date: '2026-11-01',
        end_date: '2026-11-30',
        search: 'Mercado',
        status: TransactionStatusMap.SETTLED,
        account_id: 'account-1',
        direction: TransactionDirectionMap.IN,
        credit_card_id: 'card-1',
        subcategory_id: 'sub-1',
        only_credit_card: 'true',
      }),
    ).toEqual({
      start_date: '2026-11-01',
      end_date: '2026-11-30',
      search: 'Mercado',
      status: TransactionStatusMap.SETTLED,
      account_id: 'account-1',
      direction: TransactionDirectionMap.IN,
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
      only_credit_card: true,
    });
  });

  it('omits the filters that are absent', () => {
    expect(
      apiInternals().toFilterApiData({ start_date: '2026-11-01', end_date: '2026-11-30' }),
    ).toEqual({ start_date: '2026-11-01', end_date: '2026-11-30' });
  });

  it('accepts only the allowlisted query parameters', () => {
    const params = new URLSearchParams('start_date=2026-11-01&end_date=2026-11-30&search=x');

    expect(apiInternals().parseStatementFilterQuery(params)).toEqual({
      start_date: '2026-11-01',
      end_date: '2026-11-30',
      search: 'x',
    });
    expect(() => apiInternals().parseStatementFilterQuery(new URLSearchParams('bogus=1')))
      .toThrow(ServiceValidationError);
  });
});

describe('Statement BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps the period and every filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        start_date: '2026-11-01',
        end_date: '2026-11-30',
        search: 'Mercado',
        status: TransactionStatusMap.PENDING,
        account_id: 'account-1',
        direction: TransactionDirectionMap.OUT,
        credit_card_id: 'card-1',
        subcategory_id: 'sub-1',
        only_credit_card: false,
      }),
    ).toEqual({
      start_date: '2026-11-01',
      end_date: '2026-11-30',
      search: 'Mercado',
      status: TransactionStatusMap.PENDING,
      account_id: 'account-1',
      direction: TransactionDirectionMap.OUT,
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
      only_credit_card: false,
    });
  });

  it('revives the dates of the serialised domain payload', () => {
    const payload = {
      ...statementProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      expected_on: expectedOn.toISOString(),
    } as unknown as Statement;

    const statement = bffInternals().toData(payload);

    expect(statement.expected_on).toBeInstanceOf(Date);
    expect(statement.expected_on.toISOString()).toBe(expectedOn.toISOString());
    expect(statement.account.createdAt).toBeInstanceOf(Date);
  });
});