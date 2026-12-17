import { HttpClient, Result } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { StatementSourceMap } from '../enum';
import { statementApiService } from '../services/api';
import { statementBffService } from '../services/bff';

import type { StatementApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const accountApiData = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
};

const apiData: StatementApiData = {
  id: 'statement-1',
  name: 'Mercado',
  value: '50',
  source: StatementSourceMap.TRANSACTION,
  status: TransactionStatusMap.PENDING,
  account: accountApiData,
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
};

const serialised = {
  id: 'statement-1',
  name: 'Mercado',
  value: 50,
  source: StatementSourceMap.TRANSACTION,
  status: TransactionStatusMap.PENDING,
  account: {
    id: 'account-1',
    type: 'CHECKING',
    name: 'Conta corrente',
    isActive: true,
    createdAt: createdAt.toISOString(),
  },
  direction: TransactionDirectionMap.OUT,
  expected_on: expectedOn.toISOString(),
};

const filters = { start_date: '2026-11-01', end_date: '2026-11-30' };

function apiInternals() {
  return statementApiService as unknown as {
    toData: (data: StatementApiData) => unknown;
  };
}

describe('Statement API service fetchList', () => {
  afterEach(() => jest.restoreAllMocks());

  it('requests the period without pagination and maps every entry', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([apiData]));

    const result = await statementApiService.fetchList('token', new URLSearchParams(filters));

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/statement',
      baseUrl: 'http://localhost:8000',
      config: { params: filters, token: 'token' },
    });
    expect(result.instance).toHaveLength(1);
    expect(result.instance?.[0]).toMatchObject({ id: 'statement-1', value: 50 });
  });

  it('propagates a failed response', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    const result = await statementApiService.fetchList('token', new URLSearchParams(filters));

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('boom');
  });

  it('rejects a request without a period before calling the API', async () => {
    const spy = jest.spyOn(HttpClient, 'get');

    await expect(statementApiService.fetchList('token', new URLSearchParams()))
      .rejects.toThrow(ServiceValidationError);
    expect(spy).not.toHaveBeenCalled();
  });

  it('accepts a period with only one of the bounds', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([]));

    await statementApiService.fetchList('token', new URLSearchParams({ start_date: '2026-11-01' }));

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ config: { params: { start_date: '2026-11-01', end_date: undefined }, token: 'token' } }),
    );
  });

  it('maps only_credit_card from the query string', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([]));

    await statementApiService.fetchList(
      'token',
      new URLSearchParams({ ...filters, only_credit_card: 'true' }),
    );

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        config: { params: { ...filters, only_credit_card: true }, token: 'token' },
      }),
    );
  });

  it('keeps only_credit_card false when the query string says false', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([]));

    await statementApiService.fetchList(
      'token',
      new URLSearchParams({ ...filters, only_credit_card: 'false' }),
    );

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        config: { params: { ...filters, only_credit_card: false }, token: 'token' },
      }),
    );
  });

  it('surfaces a mapping error of the payload', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(
      Result.ok([{ ...apiData, account: { ...accountApiData, created_at: 'nope' } }]),
    );

    const result = await statementApiService.fetchList('token', new URLSearchParams(filters));

    expect(result.isFailure).toBe(true);
  });
});

describe('Statement API service nested resources', () => {
  it('maps the optional nested card, subcategory and series', () => {
    const statement = apiInternals().toData({
      ...apiData,
      id: undefined,
      source: StatementSourceMap.PROJECTED,
      occurrence_index: 2,
      note: 'Nota',
      settled_on: '2026-11-12',
      occurrence_on: '2026-11-10',
      category_id: 'category-1',
      category_name: 'Casa',
      subcategory_name: 'Mercado',
      series_name: 'Aluguel',
      series_kind: TransactionKindMap.CLOSED,
      installments: 3,
      credit_card: {
        id: 'card-1',
        name: 'Cartão',
        brand: 'VISA',
        due_day: 10,
        is_active: true,
        closing_day: 3,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      subcategory: {
        id: 'sub-1',
        name: 'Mercado',
        order: 1,
        is_active: true,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      transaction_serie: {
        id: 'series-1',
        kind: TransactionKindMap.CLOSED,
        name: 'Aluguel',
        value: '1500',
        account: accountApiData,
        direction: TransactionDirectionMap.OUT,
        start_date: '2026-11-28',
        frequency_unit: TransactionFrequencyUnitMap.MONTH,
        frequency_interval: 1,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(statement).toMatchObject({
      id: 'series-1:2',
      category_name: 'Casa',
      subcategory_name: 'Mercado',
      series_name: 'Aluguel',
      installments: 3,
    });
  });
});

describe('Statement BFF service fetchList', () => {
  afterEach(() => jest.restoreAllMocks());

  it('requests the period and revives every date', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([serialised]));

    const result = await statementBffService.fetchList(filters);

    expect(spy).toHaveBeenCalledWith({
      path: '/statement',
      baseUrl: '/api',
      config: { params: filters },
    });
    const entry = result.instance?.[0];
    expect(entry?.expected_on).toBeInstanceOf(Date);
    expect(entry?.account.createdAt).toBeInstanceOf(Date);
  });

  it('propagates a failed response', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    const result = await statementBffService.fetchList(filters);

    expect(result.isFailure).toBe(true);
  });

  it('surfaces a mapping error of the payload', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(
      Result.ok([{ ...serialised, account: { ...serialised.account, createdAt: 'nope' } }]),
    );

    const result = await statementBffService.fetchList(filters);

    expect(result.isFailure).toBe(true);
  });

  it('keeps only_credit_card false in the query string', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([]));

    await statementBffService.fetchList({ ...filters, only_credit_card: false });

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ config: { params: { ...filters, only_credit_card: false } } }),
    );
  });
});