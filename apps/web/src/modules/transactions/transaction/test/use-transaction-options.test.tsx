import { renderHook, waitFor } from '@testing-library/react';

import { useAccounts } from '@/src/modules/account';
import { useCreditCards } from '@/src/modules/credit-card';
import { useCategories } from '@/src/modules/category';

import useTransactionOptions from '../hooks/use-transaction-options';

jest.mock('@/src/modules/account', () => ({ useAccounts: jest.fn() }));
jest.mock('@/src/modules/credit-card', () => ({ useCreditCards: jest.fn() }));
jest.mock('@/src/modules/category', () => ({ useCategories: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function account(id: string, name: string, isActive = true) {
  return { id, name, isActive, createdAt };
}

function creditCard(id: string, name: string, isActive = true) {
  return { id, name, isActive, createdAt };
}

function category(id: string, name: string, isActive: boolean, subcategories: Array<{
  id: string;
  name: string;
  order: number;
  is_active: boolean;
}>) {
  return { id, name, is_active: isActive, created_at: createdAt, subcategories };
}

const listAccounts = jest.fn();
const listCreditCards = jest.fn();
const listCategories = jest.fn();

describe('useTransactionOptions', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    listAccounts.mockResolvedValue({ items: [], meta: undefined });
    listCreditCards.mockResolvedValue({ items: [], meta: undefined });
    listCategories.mockResolvedValue({ items: [], meta: undefined });

    jest.mocked(useAccounts).mockReturnValue({
      fetchList: listAccounts,
      isLoading: false,
    } as never);
    jest.mocked(useCreditCards).mockReturnValue({
      fetchList: listCreditCards,
      isLoading: false,
    } as never);
    jest.mocked(useCategories).mockReturnValue({
      fetchList: listCategories,
      isLoading: false,
    } as never);
  });

  it('loads the first page of the three option sources', async () => {
    renderHook(() => useTransactionOptions());

    await waitFor(() => expect(listCategories).toHaveBeenCalled());

    expect(listAccounts).toHaveBeenCalledWith({ page: '1', limit: '50' });
    expect(listCreditCards).toHaveBeenCalledWith({ page: '1', limit: '50' });
    expect(listCategories).toHaveBeenCalledWith({ page: '1', limit: '50' });
  });

  it('keeps only the active accounts and credit cards', async () => {
    listAccounts.mockResolvedValue({
      items: [account('a1', 'Conta 1'), account('a2', 'Conta 2', false)],
      meta: undefined,
    });
    listCreditCards.mockResolvedValue({
      items: [creditCard('c1', 'Cartão 1'), creditCard('c2', 'Cartão 2', false)],
      meta: undefined,
    });

    const { result } = renderHook(() => useTransactionOptions());

    await waitFor(() => expect(result.current.accounts).toHaveLength(1));

    expect(result.current.accounts).toEqual([{ label: 'Conta 1', value: 'a1' }]);
    expect(result.current.creditCards).toEqual([{ label: 'Cartão 1', value: 'c1' }]);
  });

  it('flattens the active subcategories, ordered, prefixed by the category', async () => {
    listCategories.mockResolvedValue({
      items: [
        category('cat1', 'Casa', true, [
          { id: 's2', name: 'Feira', order: 2, is_active: true },
          { id: 's1', name: 'Mercado', order: 1, is_active: true },
          { id: 's3', name: 'Inativo', order: 3, is_active: false },
        ]),
        category('cat2', 'Inativa', false, [
          { id: 's4', name: 'Oculta', order: 1, is_active: true },
        ]),
      ],
      meta: undefined,
    });

    const { result } = renderHook(() => useTransactionOptions());

    await waitFor(() => expect(result.current.subcategories).toHaveLength(2));

    expect(result.current.subcategories).toEqual([
      { label: 'Casa › Mercado', value: 's1' },
      { label: 'Casa › Feira', value: 's2' },
    ]);
  });

  it('reports loading while any of the three sources is loading', () => {
    listAccounts.mockReturnValue(new Promise(() => {}));
    listCreditCards.mockReturnValue(new Promise(() => {}));
    listCategories.mockReturnValue(new Promise(() => {}));
    jest.mocked(useCreditCards).mockReturnValue({
      fetchList: listCreditCards,
      isLoading: true,
    } as never);

    const { result } = renderHook(() => useTransactionOptions());

    expect(result.current.isLoading).toBe(true);
  });

  it('reports the error when a request fails', async () => {
    listAccounts.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useTransactionOptions());

    await waitFor(() => expect(result.current.error).toBe('transactions.errors.options'));
    expect(result.current.accounts).toEqual([]);
  });

  it('starts empty while the first response has not arrived', async () => {
    listAccounts.mockReturnValue(new Promise(() => {}));
    listCreditCards.mockReturnValue(new Promise(() => {}));
    listCategories.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useTransactionOptions());

    expect(result.current.accounts).toEqual([]);
    expect(result.current.creditCards).toEqual([]);
    expect(result.current.subcategories).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('ignores a response that arrives after the unmount', async () => {
    let resolveAll: () => void = () => {};
    const gate = new Promise<void>((resolve) => { resolveAll = resolve; });
    listAccounts.mockReturnValue(gate.then(() => ({ items: [account('a1', 'Conta 1')], meta: undefined })));
    listCreditCards.mockReturnValue(gate.then(() => ({ items: [], meta: undefined })));
    listCategories.mockReturnValue(gate.then(() => ({ items: [], meta: undefined })));

    const { result, unmount } = renderHook(() => useTransactionOptions());
    unmount();

    resolveAll();
    await gate;
    await Promise.resolve();

    expect(result.current.accounts).toEqual([]);
  });

  it('ignores a failure that arrives after the unmount', async () => {
    let rejectAll: (reason: unknown) => void = () => {};
    const gate = new Promise<void>((_resolve, reject) => { rejectAll = reject; });
    listAccounts.mockReturnValue(gate.then(() => ({ items: [], meta: undefined })));
    listCreditCards.mockReturnValue(gate.then(() => ({ items: [], meta: undefined })));
    listCategories.mockReturnValue(gate.then(() => ({ items: [], meta: undefined })));

    const { result, unmount } = renderHook(() => useTransactionOptions());
    unmount();

    rejectAll(new Error('boom'));
    await gate.catch(() => {});
    await Promise.resolve();

    expect(result.current.error).toBeNull();
  });
});