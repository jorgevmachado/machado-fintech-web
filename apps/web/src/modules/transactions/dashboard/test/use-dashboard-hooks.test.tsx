import { renderHook, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';

import { accountBffService } from '@/src/modules/account/services/bff';
import { categoryBffService } from '@/src/modules/category/services/bff';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import useDashboardMonth from '../hooks/use-dashboard-month';
import useDashboardOnboarding from '../hooks/use-dashboard-onboarding';
import { useDashboardSummary } from '../hooks/use-dashboard-summary';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');

  return {
    ...actual,
    useUI: () => ({ locale: 'pt-BR' }),
  };
});

const shiftPeriod = jest.fn();
const setPeriod = jest.fn();

jest.mock('../../statement/hooks/use-statement-preferences', () => ({
  __esModule: true,
  default: () => ({
    monthLabel: 'novembro de 2026',
    period: { year: 2026, month: 11 },
    preferences: {
      version: 1,
      view: 'table',
      grouping: 'account',
      filtersOpen: false,
      filters: {
        start_date: '2026-11-01',
        end_date: '2026-11-30',
        status: 'SETTLED',
        account_id: 'account-1',
      },
    },
    shiftPeriod,
    setPeriod,
  }),
}));

jest.mock('@/src/modules/account/services/bff', () => ({
  accountBffService: { fetchList: jest.fn() },
}));

jest.mock('@/src/modules/category/services/bff', () => ({
  categoryBffService: { fetchList: jest.fn() },
}));

const accountFetchList = accountBffService.fetchList as jest.Mock;
const categoryFetchList = categoryBffService.fetchList as jest.Mock;

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function entry(overrides: {
  id: string;
  categoryName?: string;
  value?: number;
  direction?: typeof TransactionDirectionMap.IN | typeof TransactionDirectionMap.OUT;
}): Statement {
  return Statement.tryCreate({
    id: overrides.id,
    name: 'Mercado',
    value: overrides.value ?? 100,
    source: StatementSourceMap.TRANSACTION,
    status: TransactionStatusMap.PENDING,
    account: { id: 'account-1', type: 'CHECKING' as const, name: 'Conta corrente', isActive: true, createdAt },
    direction: overrides.direction ?? TransactionDirectionMap.OUT,
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
    category_name: overrides.categoryName,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useDashboardMonth', () => {
  it('exposes the month label and the period of the selected month', () => {
    const { result } = renderHook(() => useDashboardMonth());

    expect(result.current.monthLabel).toBe('novembro de 2026');
    expect(result.current.period).toEqual({ year: 2026, month: 11 });
    expect(result.current.filters).toEqual({ start_date: '2026-11-01', end_date: '2026-11-30' });
  });

  it('drops the statement-only filters from the dashboard request', () => {
    const { result } = renderHook(() => useDashboardMonth());

    expect(result.current.filters).not.toHaveProperty('status');
    expect(result.current.filters).not.toHaveProperty('account_id');
  });

  it('moves the month through the statement preferences, never through local state', () => {
    const { result } = renderHook(() => useDashboardMonth());

    result.current.previousMonth();
    expect(shiftPeriod).toHaveBeenCalledWith(-1);

    result.current.nextMonth();
    expect(shiftPeriod).toHaveBeenCalledWith(1);
  });

  it('jumps to the chosen month through the same preferences store', () => {
    const { result } = renderHook(() => useDashboardMonth());

    result.current.setPeriod({ year: 2024, month: 3 });

    expect(setPeriod).toHaveBeenCalledWith({ year: 2024, month: 3 });
  });
});

describe('useDashboardOnboarding', () => {
  function page<T>(items: T[]) {
    return Result.ok({ items, meta: { page: 1, limit: 1, total: items.length } });
  }

  it('reports the base registrations when both reads succeed', async () => {
    accountFetchList.mockResolvedValue(page([{ id: 'account-1' }]));
    categoryFetchList.mockResolvedValue(page([{ id: 'category-1', is_active: true }]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(result.current.hasAccounts).toBe(true);
    expect(result.current.hasActiveCategories).toBe(true);
  });

  it('reports no active category when every category is inactive', async () => {
    accountFetchList.mockResolvedValue(page([{ id: 'account-1' }]));
    categoryFetchList.mockResolvedValue(page([{ id: 'category-1', is_active: false }]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(result.current.hasActiveCategories).toBe(false);
  });

  it('becomes unavailable without surfacing an error when a read fails', async () => {
    accountFetchList.mockResolvedValue(Result.fail(['boom']));
    categoryFetchList.mockResolvedValue(page([{ id: 'category-1', is_active: true }]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('unavailable'));

    expect(result.current.hasAccounts).toBe(false);
    expect(result.current.hasActiveCategories).toBe(false);
  });

  it('becomes unavailable when the service throws', async () => {
    accountFetchList.mockRejectedValue(new Error('network'));
    categoryFetchList.mockResolvedValue(page([]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });

  it('accepts a raw array response as well as a paginated page', async () => {
    // O `TCrudList` admite as duas formas; tratar array como payload inválido
    // esconderia o guia para sempre num endpoint que responde lista crua.
    accountFetchList.mockResolvedValue(Result.ok([{ id: 'account-1' }]));
    categoryFetchList.mockResolvedValue(Result.ok([{ id: 'category-1', is_active: true }]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.hasAccounts).toBe(true);
    expect(result.current.hasActiveCategories).toBe(true);
  });

  it('should find an active category that is not the first one in the page', async () => {
    // Com page size 1 uma categoria inativa na primeira posição faria o guia
    // pedir um passo já concluído.
    accountFetchList.mockResolvedValue(page([{ id: 'account-1' }]));
    categoryFetchList.mockResolvedValue(page([
      { id: 'category-1', is_active: false },
      { id: 'category-2', is_active: true },
    ]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.hasActiveCategories).toBe(true);
  });

  it('becomes unavailable when the payload is missing', async () => {
    accountFetchList.mockResolvedValue(Result.ok(null));
    categoryFetchList.mockResolvedValue(page([{ id: 'category-1', is_active: true }]));

    const { result } = renderHook(() => useDashboardOnboarding());

    await waitFor(() => expect(result.current.status).toBe('unavailable'));
  });

  it('ignores a successful response that arrives after unmount', async () => {
    let resolveAccounts: (value: unknown) => void = () => undefined;
    accountFetchList.mockReturnValue(new Promise((resolve) => {
      resolveAccounts = resolve;
    }));
    categoryFetchList.mockResolvedValue(page([]));

    const { result, unmount } = renderHook(() => useDashboardOnboarding());

    unmount();
    resolveAccounts(Result.ok({ items: [], meta: { page: 1, limit: 1, total: 0 } }));

    await waitFor(() => expect(result.current.status).toBe('loading'));
  });

  it('ignores a failed response that arrives after unmount', async () => {
    let resolveAccounts: (value: unknown) => void = () => undefined;
    accountFetchList.mockReturnValue(new Promise((resolve) => {
      resolveAccounts = resolve;
    }));
    categoryFetchList.mockResolvedValue(page([]));

    const { result, unmount } = renderHook(() => useDashboardOnboarding());

    unmount();
    resolveAccounts(Result.fail(['boom']));

    await waitFor(() => expect(result.current.status).toBe('loading'));
  });

  it('ignores a rejection that arrives after unmount', async () => {
    let rejectAccounts: (reason: unknown) => void = () => undefined;
    accountFetchList.mockReturnValue(new Promise((_resolve, reject) => {
      rejectAccounts = reject;
    }));
    categoryFetchList.mockResolvedValue(page([]));

    const { result, unmount } = renderHook(() => useDashboardOnboarding());

    unmount();
    rejectAccounts(new Error('network'));

    await waitFor(() => expect(result.current.status).toBe('loading'));
  });
});

describe('useDashboardSummary', () => {
  const labels = { unclassified: 'Sem classificação', others: 'Outras' };

  it('derives every block from the entries in one pass', () => {
    const { result } = renderHook(() =>
      useDashboardSummary([entry({ id: 'a', categoryName: 'Mercado' })], labels),
    );

    expect(result.current.summary.outflow).toBe(100);
    expect(result.current.outflowByCategory.slices).toHaveLength(1);
    expect(result.current.outflowByAccount.slices).toHaveLength(1);
  });

  it('derives the inflow chart from the inflows of the same entries', () => {
    const { result } = renderHook(() =>
      useDashboardSummary(
        [
          entry({ id: 'out', categoryName: 'Mercado', value: 100 }),
          entry({ id: 'in', value: 900, direction: TransactionDirectionMap.IN }),
        ],
        labels,
      ),
    );

    expect(result.current.inflowByAccount.total).toBe(900);
    expect(result.current.outflowByAccount.total).toBe(100);
  });

  it('keeps the same object while the entries and labels do not change', () => {
    const entries = [entry({ id: 'a' })];
    const { result, rerender } = renderHook(() => useDashboardSummary(entries, labels));

    const first = result.current;
    rerender();

    expect(result.current).toBe(first);
  });

  it('recomputes when the labels change', () => {
    const entries = [entry({ id: 'a' })];
    const { result, rerender } = renderHook(
      ({ translated }) => useDashboardSummary(entries, translated),
      { initialProps: { translated: labels } },
    );

    const first = result.current;
    rerender({ translated: { unclassified: 'Unclassified', others: 'Others' } });

    expect(result.current).not.toBe(first);
    expect(result.current.outflowByCategory.slices[0]?.label).toBe('Unclassified');
  });
});
