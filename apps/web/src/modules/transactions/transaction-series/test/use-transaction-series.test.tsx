import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert } from '@fintech/ui';

import useTransactionSeries from '../hooks/use-transaction-series';
import { TransactionSeries } from '../schemas';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../enum';
import { TransactionDirectionMap } from '../../transaction/enum';
import { transactionSeriesBffService } from '../services/bff';

jest.mock('@fintech/ui', () => ({ useAlert: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta',
  isActive: true,
  createdAt,
};

function series() {
  return TransactionSeries.tryCreate({
    id: 'series-1',
    kind: TransactionKindMap.CLOSED,
    name: 'Aluguel',
    value: 1500,
    account,
    direction: TransactionDirectionMap.OUT,
    start_date: createdAt,
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    createdAt,
  });
}

const persistBody = {
  kind: TransactionKindMap.CLOSED,
  name: 'Aluguel',
  value: 1500,
  account,
  direction: TransactionDirectionMap.OUT,
  start_date: createdAt,
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
};

describe('useTransactionSeries', () => {
  const showAlert = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAlert).mockReturnValue({ showAlert } as never);

    jest.spyOn(transactionSeriesBffService, 'fetchItem').mockResolvedValue(Result.ok(series()));
    jest.spyOn(transactionSeriesBffService, 'create').mockResolvedValue(Result.ok(series()));
    jest.spyOn(transactionSeriesBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(transactionSeriesBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  it('loads the series by identifier and exposes it', async () => {
    const { result } = renderHook(() => useTransactionSeries('series-1'));

    await act(() => result.current.fetchById('series-1'));

    expect(transactionSeriesBffService.fetchItem).toHaveBeenCalledWith('series-1');
    expect(result.current.series?.name).toBe('Aluguel');
    expect(result.current.error).toBeNull();
  });

  it('alerts and reports the error when the fetch fails', async () => {
    jest.mocked(transactionSeriesBffService.fetchItem).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useTransactionSeries('series-1'));
    const outcome = await act(() => result.current.fetchById('series-1'));

    expect(outcome).toBeUndefined();
    expect(result.current.series).toBeNull();
    expect(result.current.error).toBe('boom');
    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
  });

  it('ignores a series that belongs to another identifier', async () => {
    const { result } = renderHook(() => useTransactionSeries('series-2'));

    await act(() => result.current.fetchById('series-1'));

    expect(result.current.series).toBeNull();
  });

  it('creates when the payload has no identifier', async () => {
    const { result } = renderHook(() => useTransactionSeries());

    await act(() => result.current.persist(persistBody));

    expect(transactionSeriesBffService.create).toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.series.success.create',
    });
  });

  it('updates when the payload has an identifier', async () => {
    const { result } = renderHook(() => useTransactionSeries());

    await act(() => result.current.persist({ ...persistBody, id: 'series-1' }));

    expect(transactionSeriesBffService.update).toHaveBeenCalledWith(
      'series-1',
      expect.objectContaining({ name: 'Aluguel' }),
    );
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.series.success.update',
    });
  });

  it('alerts and returns undefined when the persist fails', async () => {
    jest.mocked(transactionSeriesBffService.create).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useTransactionSeries());
    const outcome = await act(() => result.current.persist(persistBody));

    expect(outcome).toBeUndefined();
    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
  });

  it('removes the series and reports success', async () => {
    const { result } = renderHook(() => useTransactionSeries());

    const outcome = await act(() => result.current.remove('series-1'));

    expect(transactionSeriesBffService.delete).toHaveBeenCalledWith('series-1');
    expect(outcome).toBe(true);
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.series.success.delete',
    });
  });

  it('alerts and returns false when the delete fails', async () => {
    jest.mocked(transactionSeriesBffService.delete).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useTransactionSeries());
    const outcome = await act(() => result.current.remove('series-1'));

    expect(outcome).toBe(false);
    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
  });
});