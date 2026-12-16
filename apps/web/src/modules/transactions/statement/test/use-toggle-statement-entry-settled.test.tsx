import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert } from '@fintech/ui';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { transactionBffService } from '../../transaction/services/bff';
import { scheduledTransactionBffService } from '../../scheduled-transaction/services/bff';
import { StatementSourceMap } from '../enum';
import { Statement } from '../schemas';
import useToggleStatementEntrySettled, {
  resolveScheduledStoredId,
  toScheduledTransactionPersist,
  toTransactionPersist,
} from '../hooks/use-toggle-statement-entry-settled';

jest.mock('@fintech/ui', () => ({ useAlert: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  isActive: true,
  createdAt,
};

function entry(overrides: Record<string, unknown> = {}): Statement {
  return Statement.tryCreate({
    id: 'statement-1',
    name: 'Mercado',
    value: 50,
    source: StatementSourceMap.TRANSACTION,
    status: TransactionStatusMap.PENDING,
    account,
    direction: TransactionDirectionMap.OUT,
    expected_on: expectedOn,
    ...overrides,
  });
}

function occurrence(overrides: Record<string, unknown> = {}): Statement {
  return entry({
    id: 'series-1:1',
    source: StatementSourceMap.PROJECTED,
    occurrence_index: 1,
    occurrence_on: expectedOn,
    transaction_serie: {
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
    },
    ...overrides,
  });
}

describe('toTransactionPersist', () => {
  it('settles a pending entry and anchors the settled date on the expected one', () => {
    expect(toTransactionPersist(entry())).toMatchObject({
      id: 'statement-1',
      status: TransactionStatusMap.SETTLED,
      settled_on: expectedOn,
    });
  });

  it('reverts a settled entry and clears the settled date', () => {
    expect(
      toTransactionPersist(entry({ status: TransactionStatusMap.SETTLED })),
    ).toMatchObject({
      status: TransactionStatusMap.PENDING,
      settled_on: undefined,
    });
  });
});

describe('toScheduledTransactionPersist', () => {
  it('settles the occurrence with its anchors', () => {
    expect(toScheduledTransactionPersist(occurrence())).toMatchObject({
      status: TransactionStatusMap.SETTLED,
      settled_on: expectedOn,
      occurrence_on: expectedOn,
      occurrence_index: 1,
    });
  });

  it('reverts a settled occurrence and clears the settled date', () => {
    const persist = toScheduledTransactionPersist(occurrence({ status: TransactionStatusMap.SETTLED }));

    expect(persist.status).toBe(TransactionStatusMap.PENDING);
    expect(persist.settled_on).toBeUndefined();
  });

  it('falls back to the expected date and index zero when the payload omits them', () => {
    const payload = toScheduledTransactionPersist(
      entry({ source: StatementSourceMap.SCHEDULED, occurrence_index: undefined }),
    );

    expect(payload.occurrence_on).toBe(expectedOn);
    expect(payload.occurrence_index).toBe(0);
  });
});

describe('resolveScheduledStoredId', () => {
  it('returns the stored id of a saved occurrence', () => {
    expect(resolveScheduledStoredId(occurrence({ id: 'occurrence-1' }))).toBe('occurrence-1');
  });

  it('returns undefined for a projected occurrence addressed by its synthetic key', () => {
    expect(resolveScheduledStoredId(occurrence())).toBeUndefined();
  });

  it('returns undefined when the entry has no id at all', () => {
    expect(resolveScheduledStoredId(occurrence({ id: '' }))).toBeUndefined();
  });
});

describe('useToggleStatementEntrySettled', () => {
  const showAlert = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAlert).mockReturnValue({ showAlert } as never);
    jest.spyOn(transactionBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(scheduledTransactionBffService, 'createOccurrence').mockResolvedValue(Result.ok({} as never));
    jest.spyOn(scheduledTransactionBffService, 'updateOccurrence').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  it('settles a standalone transaction through the transaction route', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() => result.current.toggleSettled(entry()));

    expect(transactionBffService.update).toHaveBeenCalledWith('statement-1', expect.anything());
    expect(updated?.status).toBe(TransactionStatusMap.SETTLED);
    expect(result.current.togglingId).toBeNull();
  });

  it('reverts a settled transaction', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() =>
      result.current.toggleSettled(entry({ status: TransactionStatusMap.SETTLED })),
    );

    expect(updated?.status).toBe(TransactionStatusMap.PENDING);
  });

  it('alerts when the transaction update fails', async () => {
    jest.mocked(transactionBffService.update).mockResolvedValue(Result.fail('boom'));
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() => result.current.toggleSettled(entry()));

    expect(updated).toBeUndefined();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.statement.error.settle',
    });
  });

  it('creates the occurrence when it was never stored', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    await act(() => result.current.toggleSettled(occurrence()));

    expect(scheduledTransactionBffService.createOccurrence).toHaveBeenCalledWith(
      'series-1',
      expect.objectContaining({ occurrence_index: 1 }),
    );
    expect(scheduledTransactionBffService.updateOccurrence).not.toHaveBeenCalled();
  });

  it('updates the occurrence when it is already stored', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    await act(() => result.current.toggleSettled(occurrence({ id: 'occurrence-1' })));

    expect(scheduledTransactionBffService.updateOccurrence).toHaveBeenCalledWith(
      'series-1',
      'occurrence-1',
      expect.anything(),
    );
    expect(scheduledTransactionBffService.createOccurrence).not.toHaveBeenCalled();
  });

  it('alerts when the occurrence has no series', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() =>
      result.current.toggleSettled(entry({ source: StatementSourceMap.SCHEDULED })),
    );

    expect(updated).toBeUndefined();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.scheduled.errors.missing_series',
    });
  });

  it('alerts when the occurrence save fails', async () => {
    jest.mocked(scheduledTransactionBffService.createOccurrence).mockResolvedValue(Result.fail('boom'));
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() => result.current.toggleSettled(occurrence()));

    expect(updated).toBeUndefined();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.statement.error.settle',
    });
  });

  it('ignores a canceled entry', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    const updated = await act(() =>
      result.current.toggleSettled(entry({ status: TransactionStatusMap.CANCELED })),
    );

    expect(updated).toBeUndefined();
    expect(transactionBffService.update).not.toHaveBeenCalled();
  });

  it('keeps the toggling id of the other entry when two saves overlap', async () => {
    let releaseFirst: (value: unknown) => void = () => {};
    jest.mocked(transactionBffService.update)
      .mockReturnValueOnce(new Promise((resolve) => { releaseFirst = resolve; }) as never)
      .mockResolvedValueOnce(Result.ok({ message: 'ok' }));
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    let first: Promise<unknown> = Promise.resolve();
    act(() => { first = result.current.toggleSettled(entry({ id: 'statement-1' })); });
    await act(() => result.current.toggleSettled(entry({ id: 'statement-2' })));

    expect(result.current.togglingId).toBeNull();

    await act(async () => {
      releaseFirst(Result.ok({ message: 'ok' }));
      await first;
    });
  });

  it('clears the toggling id after a successful save', async () => {
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    await act(() => result.current.toggleSettled(entry()));

    expect(result.current.togglingId).toBeNull();
  });

  it('ignores a second click on the same entry while the first is in flight', async () => {
    let release: (value: unknown) => void = () => {};
    jest.mocked(transactionBffService.update).mockReturnValue(
      new Promise((resolve) => { release = resolve; }) as never,
    );
    const { result } = renderHook(() => useToggleStatementEntrySettled());

    let first: Promise<unknown> = Promise.resolve();
    act(() => { first = result.current.toggleSettled(entry()); });
    const second = await act(() => result.current.toggleSettled(entry()));

    expect(second).toBeUndefined();
    expect(transactionBffService.update).toHaveBeenCalledTimes(1);

    await act(async () => {
      release(Result.ok({ message: 'ok' }));
      await first;
    });
  });
});