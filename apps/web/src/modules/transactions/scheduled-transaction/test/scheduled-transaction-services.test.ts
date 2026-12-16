import { HttpClient, Result } from '@fintech/shared';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { scheduledTransactionApiService } from '../services/api';
import { scheduledTransactionBffService } from '../services/bff';

import type { ScheduledTransactionApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const accountApiData = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
};

const seriesApiData = {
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
};

const apiData: ScheduledTransactionApiData = {
  id: 'occurrence-1',
  name: 'Aluguel',
  value: '1500',
  status: TransactionStatusMap.PENDING,
  account: accountApiData,
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
  occurrence_on: '2026-11-10',
  occurrence_index: 1,
  transaction_serie: seriesApiData,
  created_at: '2026-01-01T00:00:00.000Z',
};

const serialised = {
  ...apiData,
  id: 'occurrence-1',
  value: 1500,
  account: {
    id: 'account-1',
    type: 'CHECKING',
    name: 'Conta corrente',
    isActive: true,
    createdAt: createdAt.toISOString(),
  },
  expected_on: expectedOn.toISOString(),
  occurrence_on: expectedOn.toISOString(),
  occurrence_index: 1,
  transaction_serie: {
    ...seriesApiData,
    value: 1500,
    account: {
      id: 'account-1',
      type: 'CHECKING',
      name: 'Conta corrente',
      isActive: true,
      createdAt: createdAt.toISOString(),
    },
    start_date: '2026-11-28',
    createdAt: createdAt.toISOString(),
  },
  createdAt: createdAt.toISOString(),
};

const persistPayload = {
  name: 'Aluguel',
  value: 1500,
  account: {
    id: 'account-1',
    type: 'CHECKING' as const,
    name: 'Conta corrente',
    isActive: true,
    createdAt,
  },
  direction: TransactionDirectionMap.OUT,
  expected_on: expectedOn,
  occurrence_on: expectedOn,
  occurrence_index: 1,
};

describe('ScheduledTransaction API service nested routes', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists the occurrences under the series path', async () => {
    const spy = jest
      .spyOn(HttpClient, 'get')
      .mockResolvedValue(Result.ok({ items: [apiData], meta: {} }));

    const result = await scheduledTransactionApiService.fetchListBySeries('token', 'series-1', { page: '1' });

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1',
      baseUrl: 'http://localhost:8000',
      config: { params: { page: '1' }, token: 'token' },
    });
    expect(result.isOk).toBe(true);
    expect(result.instance).toMatchObject({ items: [{ id: 'occurrence-1' }] });
  });

  it('supports a non-paginated list', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([apiData]));

    const result = await scheduledTransactionApiService.fetchListBySeries('token', 'series-1');

    expect(result.instance).toMatchObject([{ id: 'occurrence-1' }]);
  });

  it('propagates a failed list', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    const result = await scheduledTransactionApiService.fetchListBySeries('token', 'series-1');

    expect(result.isFailure).toBe(true);
  });

  it('fetches one occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok(apiData));

    const result = await scheduledTransactionApiService.fetchOccurrence('token', 'series-1', 'occurrence-1');

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: 'http://localhost:8000',
      config: { token: 'token' },
    });
    expect(result.instance?.id).toBe('occurrence-1');
  });

  it('propagates a failed item fetch', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    expect((await scheduledTransactionApiService.fetchOccurrence('t', 's', 'o')).isFailure).toBe(true);
  });

  it('creates an occurrence under the series path', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok(apiData));

    const result = await scheduledTransactionApiService.createOccurrence('token', 'series-1', {
      name: 'Aluguel',
      value: 1500,
      account: { id: 'account-1' },
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      occurrence_on: '2026-11-10',
      occurrence_index: 1,
      note: '',
    });

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1',
      baseUrl: 'http://localhost:8000',
      config: {
        body: expect.objectContaining({ name: 'Aluguel', occurrence_index: 1 }),
        token: 'token',
      },
    });
    expect(result.instance?.id).toBe('occurrence-1');
  });

  it('propagates a failed creation', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.fail('boom'));

    const result = await scheduledTransactionApiService.createOccurrence('token', 'series-1', {
      name: 'Aluguel',
      value: 1500,
      account: { id: 'account-1' },
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      occurrence_on: '2026-11-10',
      occurrence_index: 1,
    });

    expect(result.isFailure).toBe(true);
  });

  it('updates an occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({ message: 'ok' }));

    await scheduledTransactionApiService.updateOccurrence('token', 'series-1', 'occurrence-1', {
      name: 'Aluguel',
      value: 1500,
      account: { id: 'account-1' },
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      occurrence_on: '2026-11-10',
      occurrence_index: 1,
    });

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: 'http://localhost:8000',
      config: { body: expect.objectContaining({ name: 'Aluguel' }), token: 'token' },
    });
  });

  it('deletes an occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.ok({ message: 'ok' }));

    await scheduledTransactionApiService.deleteOccurrence('token', 'series-1', 'occurrence-1');

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: 'http://localhost:8000',
      config: { token: 'token' },
    });
  });
});

describe('ScheduledTransaction BFF service nested routes', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists the occurrences under the series path and revives the dates', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([serialised]));

    const result = await scheduledTransactionBffService.fetchListBySeries('series-1', { name: 'Aluguel' });

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1',
      baseUrl: '/api',
      config: { params: { name: 'Aluguel' } },
    });
    expect(result.instance).toMatchObject([{ id: 'occurrence-1' }]);
  });

  it('supports a paginated list', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok({ items: [serialised], meta: {} }));

    const result = await scheduledTransactionBffService.fetchListBySeries('series-1');

    expect(result.instance).toMatchObject({ items: [{ id: 'occurrence-1' }] });
  });

  it('propagates a failed list', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    expect((await scheduledTransactionBffService.fetchListBySeries('series-1')).isFailure).toBe(true);
  });

  it('fetches one occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok(serialised));

    const result = await scheduledTransactionBffService.fetchOccurrence('series-1', 'occurrence-1');

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: '/api',
    });
    expect(result.instance?.id).toBe('occurrence-1');
  });

  it('propagates a failed item fetch', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    expect((await scheduledTransactionBffService.fetchOccurrence('s', 'o')).isFailure).toBe(true);
  });

  it('creates an occurrence with the serialised payload', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok(serialised));

    const result = await scheduledTransactionBffService.createOccurrence('series-1', persistPayload);

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1',
      baseUrl: '/api',
      config: {
        body: expect.objectContaining({
          expected_on: '2026-11-10',
          occurrence_on: '2026-11-10',
          occurrence_index: 1,
        }),
      },
    });
    expect(result.instance?.id).toBe('occurrence-1');
  });

  it('propagates a failed creation', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.fail('boom'));

    expect((await scheduledTransactionBffService.createOccurrence('s', persistPayload)).isFailure).toBe(true);
  });

  it('updates an occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({ message: 'ok' }));

    await scheduledTransactionBffService.updateOccurrence('series-1', 'occurrence-1', persistPayload);

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: '/api',
      config: { body: expect.objectContaining({ occurrence_index: 1 }) },
    });
  });

  it('deletes an occurrence by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.ok({ message: 'ok' }));

    await scheduledTransactionBffService.deleteOccurrence('series-1', 'occurrence-1');

    expect(spy).toHaveBeenCalledWith({
      path: '/transactions/scheduled/series-1/occurrence-1',
      baseUrl: '/api',
    });
  });
});