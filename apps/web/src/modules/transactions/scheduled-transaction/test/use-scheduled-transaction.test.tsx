import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import useScheduledTransaction from '../hooks/use-scheduled-transaction';
import { ScheduledTransaction } from '../schemas';
import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { scheduledTransactionBffService } from '../services/bff';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const meta = { current_page: 1, total_pages: 3, total: 3, limit: 10, offset: 0 };

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta',
  isActive: true,
  createdAt,
};

const series = {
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
};

function occurrence(id = 'occurrence-1') {
  return ScheduledTransaction.tryCreate({
    id,
    name: 'Aluguel',
    value: 1500,
    status: TransactionStatusMap.PENDING,
    account,
    direction: TransactionDirectionMap.OUT,
    expected_on: createdAt,
    occurrence_on: createdAt,
    occurrence_index: 1,
    transaction_serie: series,
    createdAt,
  });
}

const persistBody = {
  name: 'Aluguel',
  value: 1500,
  account,
  direction: TransactionDirectionMap.OUT,
  expected_on: createdAt,
  occurrence_on: createdAt,
  occurrence_index: 1,
};

describe('useScheduledTransaction', () => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(scheduledTransactionBffService, 'fetchListBySeries').mockResolvedValue(
      Result.ok({ items: [], meta }),
    );
    jest.spyOn(scheduledTransactionBffService, 'createOccurrence').mockResolvedValue(Result.ok(occurrence()));
    jest.spyOn(scheduledTransactionBffService, 'updateOccurrence').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(scheduledTransactionBffService, 'deleteOccurrence').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  it('lists the occurrences of a series and stores them with the meta', async () => {
    const item = occurrence();
    jest.mocked(scheduledTransactionBffService.fetchListBySeries).mockResolvedValue(
      Result.ok({ items: [item], meta }),
    );

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1'));

    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalledWith(
      'series-1',
      {},
    );
    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('adds the default limit of 10 when only the page is given', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1', { page: '2' }));

    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalledWith(
      'series-1',
      { page: '2', limit: '10' },
    );
  });

  it('supports a non-paginated response', async () => {
    const item = occurrence();
    jest.mocked(scheduledTransactionBffService.fetchListBySeries).mockResolvedValue(Result.ok([item]));

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1'));

    expect(result.current.items).toEqual([item]);
  });

  it('alerts and keeps the list when the fetch fails', async () => {
    jest.mocked(scheduledTransactionBffService.fetchListBySeries).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1'));

    expect(result.current.items).toEqual([]);
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'list', messagePrefix: 'transactions' }),
    );
  });

  it('creates an occurrence without an identifier and refreshes the series', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.persist('series-1', persistBody));

    expect(scheduledTransactionBffService.createOccurrence).toHaveBeenCalledWith('series-1', persistBody);
    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalled();
  });

  it('updates an occurrence with an identifier and refreshes the series', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.persist('series-1', { ...persistBody, id: 'occurrence-1' }));

    expect(scheduledTransactionBffService.updateOccurrence).toHaveBeenCalledWith(
      'series-1',
      'occurrence-1',
      expect.objectContaining({ name: 'Aluguel' }),
    );
    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalled();
  });

  it('does not refresh when the create fails', async () => {
    jest.mocked(scheduledTransactionBffService.createOccurrence).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.persist('series-1', persistBody));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'create' }),
    );
  });

  it('does not refresh when the update fails', async () => {
    jest.mocked(scheduledTransactionBffService.updateOccurrence).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.persist('series-1', { ...persistBody, id: 'occurrence-1' }));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
  });

  it('removes an occurrence and refreshes the series', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.remove('series-1', 'occurrence-1'));

    expect(scheduledTransactionBffService.deleteOccurrence).toHaveBeenCalledWith('series-1', 'occurrence-1');
    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalled();
  });

  it('does not refresh when the delete fails', async () => {
    jest.mocked(scheduledTransactionBffService.deleteOccurrence).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.remove('series-1', 'occurrence-1'));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'delete' }),
    );
  });

  it('goToPage loads the requested page of the series', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1'));
    jest.mocked(scheduledTransactionBffService.fetchListBySeries).mockClear();

    await act(() => result.current.goToPage('series-1', 2));

    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalledWith(
      'series-1',
      { page: '2', limit: '10' },
    );
  });

  it('goToPage ignores the page already loaded', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.fetchList('series-1'));
    jest.mocked(scheduledTransactionBffService.fetchListBySeries).mockClear();

    await act(() => result.current.goToPage('series-1', 1));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
  });

  it('goToPage does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.goToPage('series-1', 2));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
  });

  it('refresh reloads the series occurrences', async () => {
    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.refresh('series-1'));

    expect(scheduledTransactionBffService.fetchListBySeries).toHaveBeenCalledTimes(1);
  });

  it('refresh does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = renderHook(() => useScheduledTransaction());
    await act(() => result.current.refresh('series-1'));

    expect(scheduledTransactionBffService.fetchListBySeries).not.toHaveBeenCalled();
  });
});