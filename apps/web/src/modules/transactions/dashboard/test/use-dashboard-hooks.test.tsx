import { act, renderHook, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';

import { accountBffService } from '@/src/modules/account/services/bff';
import { categoryBffService } from '@/src/modules/category/services/bff';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import useDashboardPeriod from '../hooks/use-dashboard-period';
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

/** O que o mock das preferências devolve; os testes trocam o período por aqui. */
let preferencesState = {
  monthLabel: 'novembro de 2026',
  period: { year: 2026, month: 11 } as { year: number; month: number } | null,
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
};

// Os helpers de data são os reais: o que se testa aqui é o hook, não o mock.
jest.mock('../../statement/hooks/use-statement-preferences', () => ({
  __esModule: true,
  ...jest.requireActual('../../statement/hooks/use-statement-preferences'),
  default: () => ({ ...preferencesState, shiftPeriod, setPeriod }),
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
  preferencesState = {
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
  };
});

describe('useDashboardPeriod', () => {
  it('opens on the yearly mode by default, covering the whole year', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    expect(result.current.mode).toBe('year');
    expect(result.current.periodLabel).toBe('2026');
    expect(result.current.filters).toEqual({ start_date: '2026-01-01', end_date: '2026-12-31' });
  });

  it('keeps the month from the preferences in both modes', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    expect(result.current.period).toEqual({ year: 2026, month: 11 });
  });

  it('drops the statement-only filters from the dashboard request', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    expect(result.current.filters).not.toHaveProperty('status');
    expect(result.current.filters).not.toHaveProperty('account_id');
  });

  it('shows the month range and the long month label after switching to the monthly mode', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    act(() => result.current.setMode('month'));

    expect(result.current.mode).toBe('month');
    expect(result.current.periodLabel).toBe('novembro de 2026');
    expect(result.current.filters).toEqual({ start_date: '2026-11-01', end_date: '2026-11-30' });
  });

  it('shifts a whole year through the preferences in the yearly mode, keeping the month', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    act(() => result.current.nextPeriod());
    expect(setPeriod).toHaveBeenCalledWith({ year: 2027, month: 11 });

    act(() => result.current.previousPeriod());
    expect(setPeriod).toHaveBeenCalledWith({ year: 2025, month: 11 });
  });

  it('shifts a single month through the preferences in the monthly mode', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    act(() => result.current.setMode('month'));
    act(() => result.current.previousPeriod());

    expect(shiftPeriod).toHaveBeenCalledWith(-1);
    expect(setPeriod).not.toHaveBeenCalled();
  });

  it('jumps to the chosen month through the same preferences store', () => {
    const { result } = renderHook(() => useDashboardPeriod());

    result.current.setPeriod({ year: 2024, month: 3 });

    expect(setPeriod).toHaveBeenCalledWith({ year: 2024, month: 3 });
  });

  it('falls back to the current year when the stored period cannot be read', () => {
    preferencesState = { ...preferencesState, period: null };

    const { result } = renderHook(() => useDashboardPeriod());
    const currentYear = new Date().getFullYear();

    expect(result.current.period).toBeNull();
    expect(result.current.periodLabel).toBe(String(currentYear));
    expect(result.current.filters).toEqual({
      start_date: `${currentYear}-01-01`,
      end_date: `${currentYear}-12-31`,
    });
  });

  it('shifts the fallback year from january when there is no month to keep', () => {
    preferencesState = { ...preferencesState, period: null };

    const { result } = renderHook(() => useDashboardPeriod());

    act(() => result.current.nextPeriod());

    expect(setPeriod).toHaveBeenCalledWith({ year: new Date().getFullYear() + 1, month: 1 });
  });

  it('requests the stored year right away, without waiting for the hydration gate', () => {
    // `period` é gated e chega nulo no primeiro render do cliente; o período
    // pedido não pode depender dele, senão o ano inteiro seria buscado duas vezes.
    preferencesState = { ...preferencesState, period: null };

    const { result } = renderHook(() => useDashboardPeriod());

    expect(result.current.filters).toEqual({ start_date: '2026-01-01', end_date: '2026-12-31' });
  });

  it('shifts the stored year, not the label year, before the gate settles', () => {
    preferencesState = { ...preferencesState, period: null };

    const { result } = renderHook(() => useDashboardPeriod());

    act(() => result.current.previousPeriod());

    expect(setPeriod).toHaveBeenCalledWith({ year: 2025, month: 1 });
  });

  it('falls back to the current year when the stored date is malformed', () => {
    const currentYear = new Date().getFullYear();
    preferencesState = {
      ...preferencesState,
      period: null,
      preferences: {
        ...preferencesState.preferences,
        filters: { ...preferencesState.preferences.filters, start_date: 'not-a-date' },
      },
    };

    const { result } = renderHook(() => useDashboardPeriod());

    expect(result.current.filters).toEqual({
      start_date: `${currentYear}-01-01`,
      end_date: `${currentYear}-12-31`,
    });
    expect(result.current.periodLabel).toBe(String(currentYear));

    act(() => result.current.nextPeriod());
    expect(setPeriod).toHaveBeenCalledWith({ year: currentYear + 1, month: 1 });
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
