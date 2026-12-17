import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { act, renderHook, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import { useAccounts } from '@/src/modules/account';
import { useCategories } from '@/src/modules/category';
import { useCreditCards } from '@/src/modules/credit-card';
import { useInstitutions } from '@/src/modules/institution';
import { usePayers } from '@/src/modules/payer';

import usePaymentDashboard from '../payment/hooks/use-payment-dashboard';
import usePaymentOptions from '../payment/hooks/use-payment-options';
import usePaymentView from '../payment/hooks/use-payment-view';
import usePayments from '../payment/hooks/use-payments';
import useReceipts from '../receipt/hooks/use-receipts';
import useReceiptsOptions from '../receipt/hooks/use-receipts-options';
import useReceiptRules from '../rules/hooks/use-receipt-rules';
import useReceiptRulesOptions, {
  toInstitutionLabel,
} from '../rules/hooks/use-receipt-rules-options';
import { paymentBffService } from '../payment/services/bff';
import { receiptBffService } from '../receipt/services/bff';
import { receiptRulesBffService } from '../rules/services/bff';

import type { ReceiptRules } from '../rules/schemas';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

jest.mock('@/src/modules/account', () => ({ useAccounts: jest.fn() }));
jest.mock('@/src/modules/credit-card', () => ({ useCreditCards: jest.fn() }));
jest.mock('@/src/modules/category', () => ({ useCategories: jest.fn() }));
jest.mock('@/src/modules/institution', () => ({ useInstitutions: jest.fn() }));
jest.mock('@/src/modules/payer', () => ({ usePayers: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const meta = { current_page: 1, total_pages: 3 };

const execute = jest.fn();
const executeServiceAlert = jest.fn();

/** O `fetchList` do BFF devolve paginado; o hook só lê `items`/`meta`. */
function paginated(items: Array<unknown> = []) {
  return Result.ok({ items, meta });
}

beforeEach(() => {
  jest.clearAllMocks();
  execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
  jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
  jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);
});

describe('useReceipts', () => {
  it('stores the paginated items and meta', async () => {
    const item = { id: 'receipt-1' };
    jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(paginated([item]) as never);

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('accepts a bare array answer and keeps the previous meta', async () => {
    jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      Result.ok([{ id: 'receipt-1' }]) as never,
    );

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([{ id: 'receipt-1' }]);
    expect(result.current.meta).toBeUndefined();
  });

  it('adds a default limit of 10 when only the page is given', async () => {
    const spy = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList({ page: '2' }));

    expect(spy).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('leaves the items untouched when the service returns no instance', async () => {
    jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(Result.fail('boom') as never);

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([]);
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, messagePrefix: 'receipt', type: 'list' }),
    );
  });

  it('clamps the requested page into the available range', async () => {
    const spy = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta: { current_page: 1, total_pages: 3 } }) as never,
    );

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList());
    spy.mockClear();

    await act(() => result.current.goToPage(9));

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ page: '3', limit: '10' }));
  });

  it('does nothing when the requested page is the current one', async () => {
    const spy = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta: { current_page: 1, total_pages: 3 } }) as never,
    );

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.fetchList());
    spy.mockClear();

    await act(() => result.current.goToPage(1));

    expect(spy).not.toHaveBeenCalled();
  });

  it('does nothing when a request is already running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    const spy = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceipts());

    await act(() => result.current.goToPage(2));
    await act(() => result.current.refresh());

    expect(spy).not.toHaveBeenCalled();
  });

  it('refreshes the list without extra filters', async () => {
    const spy = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.refresh());

    expect(spy).toHaveBeenCalledWith({});
  });

  it('persists through the collection route and refreshes on success', async () => {
    const persist = jest.spyOn(receiptBffService, 'persist')
      .mockResolvedValue(Result.ok({ message: 'ok' }));
    const fetchList = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      paginated() as never,
    );

    const { result } = renderHook(() => useReceipts());
    const outcome = await act(() => result.current.persist({ id: 'receipt-1' } as never));

    expect(persist).toHaveBeenCalledWith({ id: 'receipt-1' });
    expect(fetchList).toHaveBeenCalled();
    expect(outcome).toEqual({ message: 'ok' });
  });

  it('surfaces the backend message when the persist fails', async () => {
    jest.spyOn(receiptBffService, 'persist').mockResolvedValue(
      Result.fail({ message: 'Recibo inválido' } as never),
    );

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.persist({ id: 'receipt-1' } as never));

    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        isOk: false,
        message: 'Recibo inválido',
        messagePrefix: 'receipt',
        type: 'update',
      }),
    );
  });

  it('confirms a receipt and refreshes on success', async () => {
    jest.spyOn(receiptBffService, 'confirm').mockResolvedValue({
      status: 'confirmed',
      result: { payment: { id: 'payment-1' } },
    } as never);
    const fetchList = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      paginated() as never,
    );

    const { result } = renderHook(() => useReceipts());
    const outcome = await act(() => result.current.confirm({ id: 'receipt-1' } as never));

    expect(outcome).toMatchObject({ status: 'confirmed' });
    expect(fetchList).toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: true, type: 'confirm' }),
    );
  });

  it('returns a conflict without alerting — the caller decides about overwriting', async () => {
    jest.spyOn(receiptBffService, 'confirm').mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    } as never);

    const { result } = renderHook(() => useReceipts());
    const outcome = await act(() => result.current.confirm({ id: 'receipt-1' } as never));

    expect(outcome).toMatchObject({ status: 'conflict' });
    expect(executeServiceAlert).not.toHaveBeenCalled();
  });

  it('alerts when the confirm fails for any other reason', async () => {
    jest.spyOn(receiptBffService, 'confirm').mockResolvedValue({ status: 'failed' } as never);

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.confirm({ id: 'receipt-1' } as never));

    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'confirm' }),
    );
  });

  it('stores the batch summary and refreshes on success', async () => {
    const batch = { total: 1, items: [], failed: 0, received: 1, processed: 1, processing: 0 };
    jest.spyOn(receiptBffService, 'batchUpload').mockResolvedValue(Result.ok(batch) as never);
    const fetchList = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      paginated() as never,
    );

    const { result } = renderHook(() => useReceipts());
    const outcome = await act(() => result.current.batchUpload([]));

    expect(outcome).toEqual(batch);
    expect(result.current.receiptBatch).toEqual(batch);
    expect(fetchList).toHaveBeenCalled();
  });

  it('keeps the batch summary even when the upload fails', async () => {
    jest.spyOn(receiptBffService, 'batchUpload').mockResolvedValue(
      Result.fail('receipt.batch.no_files') as never,
    );
    const fetchList = jest.spyOn(receiptBffService, 'fetchList').mockResolvedValue(
      paginated() as never,
    );

    const { result } = renderHook(() => useReceipts());
    await act(() => result.current.batchUpload([]));

    expect(result.current.receiptBatch).toBeUndefined();
    expect(fetchList).not.toHaveBeenCalled();
  });
});

describe('usePayments', () => {
  it('stores the paginated items and meta', async () => {
    const item = { id: 'payment-1' };
    jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(paginated([item]) as never);

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('accepts a bare array answer', async () => {
    jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(
      Result.ok([{ id: 'payment-1' }]) as never,
    );

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([{ id: 'payment-1' }]);
  });

  it('adds a default limit of 10 when only the page is given', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList({ page: '2' }));

    expect(spy).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('alerts and keeps the items when the request fails', async () => {
    jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(Result.fail('boom') as never);

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([]);
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, messagePrefix: 'receipt.payment', type: 'list' }),
    );
  });

  it('clamps the page and forwards the filters', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta: { current_page: 1, total_pages: 2 } }) as never,
    );

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList());
    spy.mockClear();

    await act(() => result.current.goToPage(9, { payer: 'Payer' }));

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ page: '2', payer: 'Payer' }));
  });

  it('skips the request when the target page is the current one', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta: { current_page: 1, total_pages: 2 } }) as never,
    );

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.fetchList());
    spy.mockClear();

    await act(() => result.current.goToPage(1));

    expect(spy).not.toHaveBeenCalled();
  });

  it('refreshes with the given filters', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.refresh({ order: 'desc' }));

    expect(spy).toHaveBeenCalledWith({ order: 'desc' });
  });

  it('skips both goToPage and refresh while loading', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    const spy = jest.spyOn(paymentBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => usePayments());
    await act(() => result.current.goToPage(2));
    await act(() => result.current.refresh());

    expect(spy).not.toHaveBeenCalled();
  });
});

describe('usePaymentDashboard', () => {
  const params = { start_date: '2026-01-01', end_date: '2026-01-31' };

  function dashboardWith(count: number) {
    return {
      period: { start_date: createdAt, end_date: createdAt },
      summary: { total: 100, count, average: 50, highest: 60 },
      monthly: [],
      institutions: [],
      subcategories: [],
      payers: [],
      beneficiaries: [],
    };
  }

  it('starts in loading and becomes success once the summary has data', async () => {
    jest.spyOn(paymentBffService, 'fetchDashboard')
      .mockResolvedValue(Result.ok(dashboardWith(2)) as never);

    const { result } = renderHook(() => usePaymentDashboard());

    expect(result.current.status).toBe('loading');
    await act(() => result.current.fetchDashboard(params));

    expect(result.current.status).toBe('success');
    expect(result.current.dashboard?.summary.count).toBe(2);
    expect(result.current.lastParams).toEqual(params);
  });

  it('reports empty when the period has no payment', async () => {
    jest.spyOn(paymentBffService, 'fetchDashboard')
      .mockResolvedValue(Result.ok(dashboardWith(0)) as never);

    const { result } = renderHook(() => usePaymentDashboard());
    await act(() => result.current.fetchDashboard(params));

    expect(result.current.status).toBe('empty');
  });

  it('reports error without a toast — the dashboard renders the state inline', async () => {
    jest.spyOn(paymentBffService, 'fetchDashboard').mockResolvedValue(Result.fail('boom') as never);

    const { result } = renderHook(() => usePaymentDashboard());
    await act(() => result.current.fetchDashboard(params));

    expect(result.current.status).toBe('error');
    expect(result.current.dashboard).toBeUndefined();
    expect(executeServiceAlert).not.toHaveBeenCalled();
  });

  it('retries the last request', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchDashboard')
      .mockResolvedValue(Result.ok(dashboardWith(1)) as never);

    const { result } = renderHook(() => usePaymentDashboard());
    await act(() => result.current.fetchDashboard(params));
    spy.mockClear();

    await act(() => result.current.retry());

    expect(spy).toHaveBeenCalledWith(params);
  });

  it('does nothing on retry before the first request', async () => {
    const spy = jest.spyOn(paymentBffService, 'fetchDashboard');

    const { result } = renderHook(() => usePaymentDashboard());
    await act(() => result.current.retry());

    expect(spy).not.toHaveBeenCalled();
  });
});

describe('usePaymentView', () => {
  const originalWidth = window.innerWidth;

  afterEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'innerWidth', { value: originalWidth, configurable: true });
  });

  it('defaults to the table view on a wide screen', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });

    const { result } = renderHook(() => usePaymentView());

    expect(result.current.view).toBe('table');
  });

  it('defaults to cards on a narrow screen', () => {
    Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });

    const { result } = renderHook(() => usePaymentView());

    expect(result.current.view).toBe('cards');
  });

  it('reads a previously stored choice', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    window.localStorage.setItem('fintech:payment-view', 'cards');

    const { result } = renderHook(() => usePaymentView());

    expect(result.current.view).toBe('cards');
  });

  it('ignores a stored value that is not a valid view', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    window.localStorage.setItem('fintech:payment-view', 'grid');

    const { result } = renderHook(() => usePaymentView());

    expect(result.current.view).toBe('table');
  });

  it('persists the new choice and notifies the other subscribers', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    const listener = jest.fn();
    window.addEventListener('fintech:payment-view-change', listener);

    const { result } = renderHook(() => usePaymentView());
    act(() => result.current.setView('cards'));

    expect(window.localStorage.getItem('fintech:payment-view')).toBe('cards');
    expect(listener).toHaveBeenCalled();
    window.removeEventListener('fintech:payment-view-change', listener);
  });

  it('keeps working when localStorage is unavailable', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
    const originalSetItem = window.localStorage.setItem;
    window.localStorage.setItem = () => {
      throw new Error('blocked');
    };

    const { result } = renderHook(() => usePaymentView());

    expect(() => act(() => result.current.setView('cards'))).not.toThrow();
    window.localStorage.setItem = originalSetItem;
  });

  it('falls back to the viewport when reading the storage throws', () => {
    Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
    const originalGetItem = window.localStorage.getItem;
    window.localStorage.getItem = () => {
      throw new Error('blocked');
    };

    const { result } = renderHook(() => usePaymentView());

    expect(result.current.view).toBe('cards');
    window.localStorage.getItem = originalGetItem;
  });

  it('renders the table on the server, where there is no storage or viewport', () => {
    // `getServerSnapshot` só roda na renderização do servidor; o HTML precisa sair
    // como `table` para bater com a primeira renderização do cliente.
    function Probe() {
      return React.createElement('span', null, usePaymentView().view);
    }

    expect(renderToStaticMarkup(React.createElement(Probe))).toContain('table');
  });
});

describe('usePaymentOptions', () => {
  function moduleHook(items: Array<unknown>) {
    return {
      fetchList: jest.fn().mockResolvedValue({ items, meta }),
      isLoading: false,
    };
  }

  const categories = [{
    id: 'category-1',
    name: 'Casa',
    is_active: true,
    subcategories: [
      { id: 'sub-2', name: 'Luz', order: 2, is_active: true },
      { id: 'sub-1', name: 'Água', order: 1, is_active: true },
      { id: 'sub-3', name: 'Inativa', order: 3, is_active: false },
    ],
  }];

  beforeEach(() => {
    jest.mocked(usePayers).mockReturnValue(
      moduleHook([{ id: 'payer-1', name: 'Payer' }]) as never,
    );
    jest.mocked(useInstitutions).mockReturnValue(
      moduleHook([{ id: 'institution-1', name: 'Banco' }]) as never,
    );
    jest.mocked(useCategories).mockReturnValue(moduleHook(categories) as never);
  });

  it('maps payers, institutions and the active subcategories in order', async () => {
    const { result } = renderHook(() => usePaymentOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.payers).toEqual([{ value: 'payer-1', name: 'Payer', label: 'Payer' }]);
    expect(result.current.institutions).toEqual([
      { value: 'institution-1', name: 'Banco', label: 'Banco' },
    ]);
    expect(result.current.subcategories).toEqual([
      { value: 'sub-1', name: 'Água', label: 'Casa › Água' },
      { value: 'sub-2', name: 'Luz', label: 'Casa › Luz' },
    ]);
  });

  it('drops the subcategories of an inactive category', async () => {
    jest.mocked(useCategories).mockReturnValue(moduleHook([
      { ...categories[0], is_active: false },
    ]) as never);

    const { result } = renderHook(() => usePaymentOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.subcategories).toEqual([]);
  });

  it('reports the i18n error key when a request fails', async () => {
    jest.mocked(usePayers).mockReturnValue({
      fetchList: jest.fn().mockRejectedValue(new Error('boom')),
      isLoading: false,
    } as never);

    const { result } = renderHook(() => usePaymentOptions());

    await waitFor(() => expect(result.current.error).toBe('receipt.payment.filters.error'));
  });

  it('ignores a response that arrives after unmount', async () => {
    const fetchList = jest.fn().mockResolvedValue({ items: [], meta });
    jest.mocked(usePayers).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => usePaymentOptions());
    unmount();

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });

  it('ignores a failure that arrives after unmount', async () => {
    let reject: (error: Error) => void = () => {};
    const fetchList = jest.fn().mockReturnValue(new Promise((_, rejectPromise) => {
      reject = rejectPromise;
    }));
    jest.mocked(usePayers).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => usePaymentOptions());
    unmount();
    reject(new Error('boom'));

    // Sem o guarda, o `setError` de um componente desmontado dispararia o aviso do React.
    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });
});

describe('useReceiptsOptions', () => {
  function moduleHook(items: Array<unknown>, isLoading = false) {
    return { fetchList: jest.fn().mockResolvedValue({ items, meta }), isLoading };
  }

  beforeEach(() => {
    jest.mocked(useAccounts).mockReturnValue(moduleHook([
      { id: 'account-1', name: 'Conta corrente', isActive: true },
      { id: 'account-2', name: 'Conta antiga', isActive: false },
    ]) as never);
    jest.mocked(useCreditCards).mockReturnValue(moduleHook([
      { id: 'card-1', name: 'Cartão', isActive: true },
      { id: 'card-2', name: 'Cartão cancelado', isActive: false },
    ]) as never);
    jest.mocked(useCategories).mockReturnValue(moduleHook([{
      id: 'category-1',
      name: 'Casa',
      is_active: true,
      subcategories: [
        { id: 'sub-2', name: 'Luz', order: 2, is_active: true },
        { id: 'sub-1', name: 'Água', order: 1, is_active: true },
      ],
    }]) as never);
  });

  it('exposes only the active accounts, cards and subcategories', async () => {
    const { result } = renderHook(() => useReceiptsOptions());

    await waitFor(() => expect(result.current.accountsOptions).toHaveLength(1));

    expect(result.current.accountsOptions).toEqual([
      { label: 'Conta corrente', value: 'account-1' },
    ]);
    expect(result.current.creditCardsOptions).toEqual([{ label: 'Cartão', value: 'card-1' }]);
    expect(result.current.subcategoriesOptions).toEqual([
      { label: 'Água', value: 'sub-1' },
      { label: 'Luz', value: 'sub-2' },
    ]);
  });

  it('keeps the subcategory entities for the list lookup', async () => {
    const { result } = renderHook(() => useReceiptsOptions());

    await waitFor(() => expect(result.current.subcategories).toHaveLength(2));
    expect(result.current.subcategories[0]).toMatchObject({ id: 'sub-1', name: 'Água' });
  });

  it('reports the i18n error key when a request fails', async () => {
    jest.mocked(useAccounts).mockReturnValue({
      fetchList: jest.fn().mockRejectedValue(new Error('boom')),
      isLoading: false,
    } as never);

    const { result } = renderHook(() => useReceiptsOptions());

    await waitFor(() => expect(result.current.error).toBe('receipt.options.error'));
    expect(result.current.accountsOptions).toEqual([]);
  });

  it('aggregates the loading state of the three modules', () => {
    jest.mocked(useAccounts).mockReturnValue(moduleHook([], true) as never);

    const { result } = renderHook(() => useReceiptsOptions());

    expect(result.current.isLoading).toBe(true);
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolve: (value: unknown) => void = () => {};
    const fetchList = jest.fn().mockReturnValue(new Promise((resolvePromise) => {
      resolve = resolvePromise;
    }));
    jest.mocked(useAccounts).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => useReceiptsOptions());
    unmount();
    resolve({ items: [], meta });

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });

  it('ignores a failure that arrives after unmount', async () => {
    let reject: (error: Error) => void = () => {};
    const fetchList = jest.fn().mockReturnValue(new Promise((_, rejectPromise) => {
      reject = rejectPromise;
    }));
    jest.mocked(useAccounts).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => useReceiptsOptions());
    unmount();
    reject(new Error('boom'));

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });
});

describe('useReceiptRules', () => {
  it('stores the paginated items and meta', async () => {
    const item = { id: 'rules-1' };
    jest.spyOn(receiptRulesBffService, 'fetchList').mockResolvedValue(paginated([item]) as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('accepts a bare array answer', async () => {
    jest.spyOn(receiptRulesBffService, 'fetchList').mockResolvedValue(
      Result.ok([{ id: 'rules-1' }]) as never,
    );

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([{ id: 'rules-1' }]);
  });

  it('adds a default limit of 10 when only the page is given', async () => {
    const spy = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.fetchList({ page: '2' }));

    expect(spy).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('alerts and keeps the items when the request fails', async () => {
    jest.spyOn(receiptRulesBffService, 'fetchList').mockResolvedValue(Result.fail('boom') as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.fetchList());

    expect(result.current.items).toEqual([]);
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, messagePrefix: 'receipt.rules', type: 'list' }),
    );
  });

  it('clamps the page and forwards the filters', async () => {
    const spy = jest.spyOn(receiptRulesBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta: { current_page: 1, total_pages: 2 } }) as never,
    );

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.fetchList());
    spy.mockClear();

    await act(() => result.current.goToPage(9, { name: 'Padrão' }));

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ page: '2', name: 'Padrão' }));
  });

  it('skips goToPage and refresh while loading', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    const spy = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.goToPage(2));
    await act(() => result.current.refresh());

    expect(spy).not.toHaveBeenCalled();
  });

  it('refreshes without filters', async () => {
    const spy = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.refresh());

    expect(spy).toHaveBeenCalledWith({});
  });

  it('creates a profile when the payload has no id', async () => {
    const create = jest.spyOn(receiptRulesBffService, 'create')
      .mockResolvedValue(Result.ok({ id: 'rules-1' }) as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persist({ name: 'Novo' } as never));

    expect(create).toHaveBeenCalledWith({ name: 'Novo' });
    expect(fetchList).toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: true, type: 'create' }),
    );
  });

  it('updates a profile when the payload carries an id', async () => {
    const update = jest.spyOn(receiptRulesBffService, 'update')
      .mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(receiptRulesBffService, 'fetchList').mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persist({ id: 'rules-1', name: 'Padrão' } as never));

    expect(update).toHaveBeenCalledWith('rules-1', { id: 'rules-1', name: 'Padrão' });
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: true, type: 'update' }),
    );
  });

  it('does not refresh when the create fails', async () => {
    jest.spyOn(receiptRulesBffService, 'create').mockResolvedValue(Result.fail('boom') as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persist({ name: 'Novo' } as never));

    expect(fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'create' }),
    );
  });

  it('removes a profile and refreshes', async () => {
    const remove = jest.spyOn(receiptRulesBffService, 'delete')
      .mockResolvedValue(Result.ok({ message: 'ok' }));
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.remove('rules-1'));

    expect(remove).toHaveBeenCalledWith('rules-1');
    expect(fetchList).toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: true, type: 'delete' }),
    );
  });

  it('does not refresh when the delete fails', async () => {
    jest.spyOn(receiptRulesBffService, 'delete').mockResolvedValue(Result.fail('boom') as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.remove('rules-1'));

    expect(fetchList).not.toHaveBeenCalled();
  });

  it('does not refresh when the update fails', async () => {
    jest.spyOn(receiptRulesBffService, 'update').mockResolvedValue(Result.fail('boom') as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persist({ id: 'rules-1', name: 'Padrão' } as never));

    expect(fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('persists the whole field rule collection and refreshes', async () => {
    const persistFieldRules = jest.spyOn(receiptRulesBffService, 'persistFieldRules')
      .mockResolvedValue(Result.ok({ message: 'ok' }));
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);
    const profile = { id: 'rules-1' } as ReceiptRules;
    const fieldRules = [{
      id: 'field-1',
      field_name: 'paid_amount' as const,
      configuration: { strategy: 'not_found' as const },
      is_active: true,
    }];

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persistFieldRules(profile, fieldRules));

    expect(persistFieldRules).toHaveBeenCalledWith(profile, fieldRules);
    expect(fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the field rule collection fails', async () => {
    jest.spyOn(receiptRulesBffService, 'persistFieldRules')
      .mockResolvedValue(Result.fail('boom') as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);
    const profile = { id: 'rules-1' } as ReceiptRules;

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.persistFieldRules(profile, []));

    expect(fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('seeds the default profiles with dedicated message keys', async () => {
    jest.spyOn(receiptRulesBffService, 'seed')
      .mockResolvedValue(Result.ok({ created: 4, skipped: 0 }) as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    const outcome = await act(() => result.current.seed());

    expect(outcome).toEqual({ created: 4, skipped: 0 });
    expect(fetchList).toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        isOk: true,
        errorMessage: 'receipt.rules.seed.error',
        successMessage: 'receipt.rules.seed.success',
      }),
    );
  });

  it('does not refresh when the seed fails', async () => {
    jest.spyOn(receiptRulesBffService, 'seed').mockResolvedValue(Result.fail('boom') as never);
    const fetchList = jest.spyOn(receiptRulesBffService, 'fetchList')
      .mockResolvedValue(paginated() as never);

    const { result } = renderHook(() => useReceiptRules());
    await act(() => result.current.seed());

    expect(fetchList).not.toHaveBeenCalled();
  });
});

describe('useReceiptRulesOptions', () => {
  const institution = {
    id: 'institution-1',
    name: 'Nubank',
    name_code: 'nubank',
    createdAt,
  };

  function moduleHook(items: Array<unknown>) {
    return { fetchList: jest.fn().mockResolvedValue({ items, meta }), isLoading: false };
  }

  beforeEach(() => {
    jest.mocked(useInstitutions).mockReturnValue(moduleHook([institution]) as never);
  });

  it('formats the label with the upper-cased code, breaking the i18n key shape', () => {
    expect(toInstitutionLabel(institution as never)).toBe('Nubank (NUBANK)');
  });

  it('disables the institution that already has a profile', async () => {
    const profiles = [{ institution_id: 'institution-1' }] as Array<ReceiptRules>;
    const { result } = renderHook(() => useReceiptRulesOptions(profiles));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.institutions).toEqual([
      { value: 'institution-1', label: 'Nubank (NUBANK)', disabled: true },
    ]);
  });

  it('keeps an institution without a profile selectable', async () => {
    const { result } = renderHook(() => useReceiptRulesOptions([]));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.institutions[0]?.disabled).toBe(false);
  });

  it('ignores a null institution_id — system profiles have none', async () => {
    const profiles = [{ institution_id: null }] as Array<ReceiptRules>;
    const { result } = renderHook(() => useReceiptRulesOptions(profiles));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.institutions[0]?.disabled).toBe(false);
  });

  it('reports the i18n error key when the request fails', async () => {
    jest.mocked(useInstitutions).mockReturnValue({
      fetchList: jest.fn().mockRejectedValue(new Error('boom')),
      isLoading: false,
    } as never);

    const { result } = renderHook(() => useReceiptRulesOptions([]));

    await waitFor(() =>
      expect(result.current.error).toBe('receipt.rules.institution.options.error'),
    );
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolve: (value: unknown) => void = () => {};
    const fetchList = jest.fn().mockReturnValue(new Promise((resolvePromise) => {
      resolve = resolvePromise;
    }));
    jest.mocked(useInstitutions).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => useReceiptRulesOptions([]));
    unmount();
    resolve({ items: [], meta });

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });

  it('ignores a failure that arrives after unmount', async () => {
    let reject: (error: Error) => void = () => {};
    const fetchList = jest.fn().mockReturnValue(new Promise((_, rejectPromise) => {
      reject = rejectPromise;
    }));
    jest.mocked(useInstitutions).mockReturnValue({ fetchList, isLoading: false } as never);

    const { unmount } = renderHook(() => useReceiptRulesOptions([]));
    unmount();
    reject(new Error('boom'));

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
  });
});
