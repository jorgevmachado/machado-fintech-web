import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import useAccounts from '../hooks/use-accounts';
import { Account } from '../schemas';
import { AccountTypesMap } from '../enum';
import { accountBffService } from '../services/bff';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const meta = { current_page: 1, total_pages: 3, total: 3, limit: 10, offset: 0 };

function account(name = 'Conta') {
  return Account.tryCreate({
    id: 'account-1',
    name,
    type: AccountTypesMap.CHECKING,
    isActive: true,
    createdAt,
  });
}

type Hook = ReturnType<typeof useAccounts>;

describe('useAccounts', () => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  beforeEach(() => {
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(accountBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta }),
    );
    jest.spyOn(accountBffService, 'fetchItem').mockResolvedValue(Result.ok(account()));
    jest.spyOn(accountBffService, 'create').mockResolvedValue(Result.ok(account()));
    jest.spyOn(accountBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(accountBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  function render() {
    return renderHook<Hook, unknown>(() => useAccounts());
  }

  it('stores the paginated items and meta', async () => {
    const item = account();
    jest.mocked(accountBffService.fetchList).mockResolvedValue(
      Result.ok({ items: [item], meta }),
    );

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta });
    expect(result.current.items).toEqual([item]);
  });

  it('adds the default limit of 10 when only the page is given', async () => {
    const { result } = render();
    await act(() => result.current.fetchList({ page: '2' }));

    expect(accountBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('supports a non-paginated response', async () => {
    const item = account();
    jest.mocked(accountBffService.fetchList).mockResolvedValue(Result.ok([item]));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta: undefined });
  });

  it('falls back to an empty list when the response has no instance', async () => {
    jest.mocked(accountBffService.fetchList).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [], meta: undefined });
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'list', messagePrefix: 'account' }),
    );
  });

  it('creates without an identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.persist({ name: 'Nova', type: AccountTypesMap.CASH, isActive: true }));

    expect(accountBffService.create).toHaveBeenCalled();
    expect(accountBffService.fetchList).toHaveBeenCalled();
  });

  it('updates when the item has an identifier', async () => {
    const { result } = render();
    await act(() =>
      result.current.persist({ id: 'account-1', name: 'Editada', type: AccountTypesMap.CASH, isActive: true }),
    );

    expect(accountBffService.update).toHaveBeenCalledWith(
      'account-1',
      expect.objectContaining({ name: 'Editada' }),
    );
  });

  it('does not refresh when the update fails', async () => {
    jest.mocked(accountBffService.update).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() =>
      result.current.persist({ id: 'account-1', name: 'Editada', type: AccountTypesMap.CASH, isActive: true }),
    );

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('does not refresh when the create fails', async () => {
    jest.mocked(accountBffService.create).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist({ name: 'Nova', type: AccountTypesMap.CASH, isActive: true }));

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
  });

  it('removes by identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.remove('account-1'));

    expect(accountBffService.delete).toHaveBeenCalledWith('account-1');
    expect(accountBffService.fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the delete fails', async () => {
    jest.mocked(accountBffService.delete).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.remove('account-1'));

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
  });

  it('returns the item from fetchItem', async () => {
    const item = account();
    jest.mocked(accountBffService.fetchItem).mockResolvedValue(Result.ok(item));

    const { result } = render();
    const outcome = await act(() => result.current.fetchItem('account-1'));

    expect(outcome).toEqual(item);
  });

  it('goToPage loads the requested page with the default limit', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(accountBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(2));

    expect(accountBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('goToPage ignores the page already loaded', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(accountBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(1));

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
  });

  it('goToPage does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.goToPage(2));

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
  });

  it('refresh reloads the list', async () => {
    const { result } = render();
    await act(() => result.current.refresh());

    expect(accountBffService.fetchList).toHaveBeenCalledTimes(1);
  });

  it('refresh does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.refresh());

    expect(accountBffService.fetchList).not.toHaveBeenCalled();
  });
});