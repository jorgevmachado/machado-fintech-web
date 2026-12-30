import { act, renderHook, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';

import { accountBffService } from '@/src/modules/account/services/bff';
import { categoryBffService } from '@/src/modules/category/services/bff';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import useDashboardFilters, {
  filterDashboardEntries,
  matchesDashboardFilters,
} from '../hooks/use-dashboard-filters';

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
  accountId?: string;
  categoryId?: string;
  direction?: typeof TransactionDirectionMap.IN | typeof TransactionDirectionMap.OUT;
}): Statement {
  return Statement.tryCreate({
    id: overrides.id,
    name: 'Mercado',
    value: 100,
    source: StatementSourceMap.TRANSACTION,
    status: TransactionStatusMap.SETTLED,
    account: {
      id: overrides.accountId ?? 'account-1',
      type: 'CHECKING' as const,
      name: 'Conta corrente',
      isActive: true,
      createdAt,
    },
    direction: overrides.direction ?? TransactionDirectionMap.OUT,
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
    category_id: overrides.categoryId,
  });
}

function page<T>(items: T[]) {
  return Result.ok({ items, meta: { page: 1, limit: 50, total: items.length } });
}

beforeEach(() => {
  jest.clearAllMocks();
  accountFetchList.mockResolvedValue(page([]));
  categoryFetchList.mockResolvedValue(page([]));
});

describe('matchesDashboardFilters', () => {
  it('accepts every entry when no filter is chosen', () => {
    expect(matchesDashboardFilters(entry({ id: 'a' }), {})).toBe(true);
  });

  it('rejects an entry of the other direction', () => {
    const outflow = entry({ id: 'out' });

    expect(matchesDashboardFilters(outflow, { direction: TransactionDirectionMap.IN })).toBe(false);
    expect(matchesDashboardFilters(outflow, { direction: TransactionDirectionMap.OUT })).toBe(true);
  });

  it('rejects an entry of another account', () => {
    const outflow = entry({ id: 'a', accountId: 'account-1' });

    expect(matchesDashboardFilters(outflow, { account_id: 'account-2' })).toBe(false);
    expect(matchesDashboardFilters(outflow, { account_id: 'account-1' })).toBe(true);
  });

  it('rejects an entry of another category', () => {
    const outflow = entry({ id: 'a', categoryId: 'category-1' });

    expect(matchesDashboardFilters(outflow, { category_id: 'category-2' })).toBe(false);
    expect(matchesDashboardFilters(outflow, { category_id: 'category-1' })).toBe(true);
  });

  it('hides the unclassified entries when a category is chosen', () => {
    const unclassified = entry({ id: 'a' });

    expect(matchesDashboardFilters(unclassified, { category_id: 'category-1' })).toBe(false);
  });

  it('requires every chosen filter to match', () => {
    const outflow = entry({ id: 'a', accountId: 'account-1', categoryId: 'category-1' });
    const filters = {
      direction: TransactionDirectionMap.OUT,
      account_id: 'account-1',
      category_id: 'category-2',
    };

    expect(matchesDashboardFilters(outflow, filters)).toBe(false);
  });
});

describe('filterDashboardEntries', () => {
  const entries = [
    entry({ id: 'a', categoryId: 'category-1' }),
    entry({ id: 'b', categoryId: 'category-2' }),
    entry({ id: 'c', direction: TransactionDirectionMap.IN, categoryId: 'category-1' }),
  ];

  it('returns the very same array when nothing is filtered', () => {
    expect(filterDashboardEntries(entries, {})).toBe(entries);
  });

  it('keeps only the entries that pass the filters', () => {
    expect(filterDashboardEntries(entries, { category_id: 'category-1' }).map((item) => item.id))
      .toEqual(['a', 'c']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterDashboardEntries(entries, { account_id: 'account-9' })).toEqual([]);
  });
});

describe('useDashboardFilters', () => {
  it('starts with no filter and nothing active', async () => {
    const { result } = renderHook(() => useDashboardFilters());

    await waitFor(() => expect(accountFetchList).toHaveBeenCalled());

    expect(result.current.filters).toEqual({});
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it('offers only the active accounts and categories as options', async () => {
    accountFetchList.mockResolvedValue(
      page([
        { id: 'account-1', name: 'Conta corrente', isActive: true },
        { id: 'account-2', name: 'Conta antiga', isActive: false },
      ]),
    );
    categoryFetchList.mockResolvedValue(
      page([
        { id: 'category-1', name: 'Alimentação', is_active: true, subcategories: [] },
        { id: 'category-2', name: 'Antiga', is_active: false, subcategories: [] },
      ]),
    );

    const { result } = renderHook(() => useDashboardFilters());

    await waitFor(() => expect(result.current.categories).toHaveLength(1));

    expect(result.current.accounts).toEqual([{ label: 'Conta corrente', value: 'account-1' }]);
    expect(result.current.categories).toEqual([{ label: 'Alimentação', value: 'category-1' }]);
  });

  it('accepts the options when the endpoint answers with a bare array', async () => {
    accountFetchList.mockResolvedValue(
      Result.ok([{ id: 'account-1', name: 'Conta corrente', isActive: true }]),
    );

    const { result } = renderHook(() => useDashboardFilters());

    await waitFor(() => expect(result.current.accounts).toHaveLength(1));
  });

  it('offers no options when the reads fail, without breaking the hook', async () => {
    accountFetchList.mockResolvedValue(Result.fail(['boom']));
    categoryFetchList.mockRejectedValue(new Error('network'));

    const { result } = renderHook(() => useDashboardFilters());

    await waitFor(() => expect(accountFetchList).toHaveBeenCalled());

    expect(result.current.accounts).toEqual([]);
    expect(result.current.categories).toEqual([]);
  });

  it('offers no options when a read succeeds without an instance', async () => {
    accountFetchList.mockResolvedValue(Result.ok(undefined));
    categoryFetchList.mockResolvedValue(Result.ok(undefined));

    const { result } = renderHook(() => useDashboardFilters());

    await waitFor(() => expect(accountFetchList).toHaveBeenCalled());

    expect(result.current.accounts).toEqual([]);
    expect(result.current.categories).toEqual([]);
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolveAccounts: (value: unknown) => void = () => undefined;
    accountFetchList.mockReturnValue(new Promise((resolve) => {
      resolveAccounts = resolve;
    }));
    categoryFetchList.mockResolvedValue(page([]));

    const { result, unmount } = renderHook(() => useDashboardFilters());

    unmount();
    resolveAccounts(page([{ id: 'account-1', name: 'Conta corrente', isActive: true }]));

    await waitFor(() => expect(result.current.accounts).toEqual([]));
  });

  it('sets, replaces and clears a single filter', () => {
    const { result } = renderHook(() => useDashboardFilters());

    act(() => result.current.setFilter('category_id', 'category-1'));
    expect(result.current.filters).toEqual({ category_id: 'category-1' });
    expect(result.current.hasActiveFilters).toBe(true);

    act(() => result.current.setFilter('category_id', 'category-2'));
    expect(result.current.filters).toEqual({ category_id: 'category-2' });

    act(() => result.current.setFilter('category_id', undefined));
    expect(result.current.filters).toEqual({});
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it('treats an empty string as a cleared filter', () => {
    const { result } = renderHook(() => useDashboardFilters());

    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.setFilter('account_id', ''));

    expect(result.current.filters).toEqual({});
  });

  it('keeps the other filters when one is cleared', () => {
    const { result } = renderHook(() => useDashboardFilters());

    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.setFilter('category_id', 'category-1'));
    act(() => result.current.setFilter('account_id', undefined));

    expect(result.current.filters).toEqual({ category_id: 'category-1' });
  });

  it('clears every filter at once', () => {
    const { result } = renderHook(() => useDashboardFilters());

    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.setFilter('direction', TransactionDirectionMap.IN));
    act(() => result.current.clearFilters());

    expect(result.current.filters).toEqual({});
    expect(result.current.hasActiveFilters).toBe(false);
  });
});
