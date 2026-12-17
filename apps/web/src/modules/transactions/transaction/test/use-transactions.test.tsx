import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import useTransactions from '../hooks/use-transactions';
import { Transaction } from '../schemas';
import { TransactionDirectionMap, TransactionStatusMap } from '../enum';
import { transactionBffService } from '../services/bff';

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

function transaction(id = 'transaction-1') {
  return Transaction.tryCreate({
    id,
    name: 'Mercado',
    value: 10,
    status: TransactionStatusMap.PENDING,
    account,
    direction: TransactionDirectionMap.OUT,
    expected_on: createdAt,
    createdAt,
  });
}

const persistBody = {
  name: 'Mercado',
  value: 10,
  account,
  direction: TransactionDirectionMap.OUT,
  expected_on: createdAt,
};

type Hook = ReturnType<typeof useTransactions>;

describe('useTransactions', () => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  beforeEach(() => {
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(transactionBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta }),
    );
    jest.spyOn(transactionBffService, 'fetchItem').mockResolvedValue(Result.ok(transaction()));
    jest.spyOn(transactionBffService, 'create').mockResolvedValue(Result.ok(transaction()));
    jest.spyOn(transactionBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(transactionBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  function render() {
    return renderHook<Hook, unknown>(() => useTransactions());
  }

  it('stores the paginated items and meta', async () => {
    const item = transaction();
    jest.mocked(transactionBffService.fetchList).mockResolvedValue(
      Result.ok({ items: [item], meta }),
    );

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta });
    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('adds the default limit of 10 when only the page is given', async () => {
    const { result } = render();
    await act(() => result.current.fetchList({ page: '2' }));

    expect(transactionBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('keeps an explicit limit', async () => {
    const { result } = render();
    await act(() => result.current.fetchList({ page: '2', limit: '50' }));

    expect(transactionBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '50' });
  });

  it('supports a non-paginated response', async () => {
    const item = transaction();
    jest.mocked(transactionBffService.fetchList).mockResolvedValue(Result.ok([item]));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta: undefined });
    expect(result.current.items).toEqual([item]);
  });

  it('falls back to an empty list when the response has no instance', async () => {
    jest.mocked(transactionBffService.fetchList).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [], meta: undefined });
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'list', messagePrefix: 'transactions' }),
    );
  });

  it('creates without an identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.persist(persistBody));

    expect(transactionBffService.create).toHaveBeenCalled();
    expect(transactionBffService.fetchList).toHaveBeenCalled();
  });

  it('updates when the item has an identifier', async () => {
    const { result } = render();
    await act(() => result.current.persist({ ...persistBody, id: 'transaction-1' }));

    expect(transactionBffService.update).toHaveBeenCalledWith(
      'transaction-1',
      expect.objectContaining({ name: 'Mercado' }),
    );
    expect(transactionBffService.fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the update fails', async () => {
    jest.mocked(transactionBffService.update).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist({ ...persistBody, id: 'transaction-1' }));

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('does not refresh when the create fails', async () => {
    jest.mocked(transactionBffService.create).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist(persistBody));

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
  });

  it('removes by identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.remove('transaction-1'));

    expect(transactionBffService.delete).toHaveBeenCalledWith('transaction-1');
    expect(transactionBffService.fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the delete fails', async () => {
    jest.mocked(transactionBffService.delete).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.remove('transaction-1'));

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'delete' }),
    );
  });

  it('returns the item from fetchItem', async () => {
    const item = transaction();
    jest.mocked(transactionBffService.fetchItem).mockResolvedValue(Result.ok(item));

    const { result } = render();
    const outcome = await act(() => result.current.fetchItem('transaction-1'));

    expect(outcome).toEqual(item);
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'item', messagePrefix: 'transactions' }),
    );
  });

  it('goToPage loads the requested page with the default limit', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(transactionBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(2));

    expect(transactionBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('goToPage clamps a page above the last one', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(transactionBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(9));

    expect(transactionBffService.fetchList).toHaveBeenCalledWith({ page: '9', limit: '10' });
  });

  it('goToPage ignores the page already loaded', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(transactionBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(1));

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
  });

  it('goToPage does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.goToPage(2));

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
  });

  it('refresh reloads the list', async () => {
    const { result } = render();
    await act(() => result.current.refresh());

    expect(transactionBffService.fetchList).toHaveBeenCalledTimes(1);
  });

  it('refresh does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.refresh());

    expect(transactionBffService.fetchList).not.toHaveBeenCalled();
  });
});