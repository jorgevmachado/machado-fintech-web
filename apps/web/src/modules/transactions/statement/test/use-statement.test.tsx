import { act, renderHook, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert } from '@fintech/ui';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../enum';
import useStatement from '../hooks/use-statement';
import { Statement } from '../schemas';
import { statementBffService } from '../services/bff';

import type { TStatementFilter } from '../services/bff';

jest.mock('@fintech/ui', () => ({ useAlert: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  isActive: true,
  createdAt,
};

function entry(id = 'statement-1') {
  return Statement.tryCreate({
    id,
    name: 'Mercado',
    value: 50,
    source: StatementSourceMap.TRANSACTION,
    status: TransactionStatusMap.PENDING,
    account,
    direction: TransactionDirectionMap.OUT,
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
    ...(id === 'statement-2' ? { status: TransactionStatusMap.SETTLED } : {}),
  });
}

const filters: TStatementFilter = { start_date: '2026-11-01', end_date: '2026-11-30' };

describe('useStatement', () => {
  const showAlert = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAlert).mockReturnValue({ showAlert } as never);
    jest.spyOn(statementBffService, 'fetchList').mockResolvedValue(Result.ok([entry()]));
  });

  afterEach(() => jest.restoreAllMocks());

  it('loads the whole period and exposes the entries', async () => {
    const { result } = renderHook(() => useStatement(filters));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(statementBffService.fetchList).toHaveBeenCalledWith(filters);
    expect(result.current.entries).toHaveLength(1);
    expect(result.current.total).toBe(1);
    expect(result.current.error).toBeNull();
  });

  it('starts loading before the first response arrives', () => {
    jest.mocked(statementBffService.fetchList).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useStatement(filters));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.entries).toEqual([]);
    expect(result.current.total).toBe(0);
  });

  it('alerts and reports the error of a failed response', async () => {
    jest.mocked(statementBffService.fetchList).mockResolvedValue(Result.fail('boom'));

    const { result } = renderHook(() => useStatement(filters));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.entries).toEqual([]);
    expect(result.current.error).toBe('boom');
    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
  });

  it('reports the generic message when the request throws', async () => {
    jest.mocked(statementBffService.fetchList).mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useStatement(filters));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe('transactions.statement.error.load');
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.statement.error.load',
    });
  });

  it('treats a missing instance as an empty period', async () => {
    jest.mocked(statementBffService.fetchList).mockResolvedValue(Result.ok(undefined as never));

    const { result } = renderHook(() => useStatement(filters));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.entries).toEqual([]);
    expect(result.current.total).toBe(0);
  });

  it('asks again when refresh is called', async () => {
    const { result } = renderHook(() => useStatement(filters));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    jest.mocked(statementBffService.fetchList).mockClear();

    act(() => result.current.refresh());

    await waitFor(() => expect(statementBffService.fetchList).toHaveBeenCalledTimes(1));
  });

  it('asks again when the period changes', async () => {
    const { result, rerender } = renderHook(({ filters: f }) => useStatement(f), {
      initialProps: { filters },
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    jest.mocked(statementBffService.fetchList).mockClear();

    rerender({ filters: { ...filters, status: TransactionStatusMap.SETTLED } });

    await waitFor(() => expect(statementBffService.fetchList).toHaveBeenCalledTimes(1));
  });

  it('ignores the failure of an obsolete request', async () => {
    let rejectFirst: (reason: unknown) => void = () => {};
    jest.mocked(statementBffService.fetchList)
      .mockReturnValueOnce(new Promise((_resolve, reject) => { rejectFirst = reject; }) as never)
      .mockResolvedValueOnce(Result.ok([entry('statement-2')]));

    const { result, rerender } = renderHook(({ filters: f }) => useStatement(f), {
      initialProps: { filters },
    });

    rerender({ filters: { ...filters, search: 'x' } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      rejectFirst(new Error('late boom'));
    });

    expect(result.current.error).toBeNull();
    expect(result.current.entries.map((item) => item.id)).toEqual(['statement-2']);
  });

  it('ignores the response of an obsolete request', async () => {
    let resolveFirst: (value: unknown) => void = () => {};
    jest.mocked(statementBffService.fetchList)
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }) as never)
      .mockResolvedValueOnce(Result.ok([entry('statement-2')]));

    const { result, rerender } = renderHook(({ filters: f }) => useStatement(f), {
      initialProps: { filters },
    });

    rerender({ filters: { ...filters, search: 'x' } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      resolveFirst(Result.ok([entry()]));
    });

    expect(result.current.entries.map((item) => item.id)).toEqual(['statement-2']);
  });
});