import { act, renderHook } from '@testing-library/react';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import useStatementPreferences, {
  createDefaultPeriod,
  deserializeStatementPreferences,
  formatMonthLabel,
  monthRange,
} from '../hooks/use-statement-preferences';

jest.mock('@fintech/ui', () => ({ useUI: () => ({ locale: 'pt-BR' }) }));

const STORAGE_KEY = 'fintech:statement-preferences';

describe('useStatementPreferences', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('starts with the current month and the stored defaults', () => {
    const { result } = renderHook(() => useStatementPreferences());

    expect(result.current.preferences.version).toBe(1);
    expect(result.current.preferences.filters).toEqual(createDefaultPeriod());
    expect(result.current.preferences.filtersOpen).toBe(false);
    expect(result.current.monthLabel).toBe(formatMonthLabel(createDefaultPeriod().start_date, 'pt-BR'));
  });

  it('switches the view and the grouping', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setView('cards'));
    expect(result.current.preferences.view).toBe('cards');

    act(() => result.current.setGrouping('category'));
    expect(result.current.preferences.grouping).toBe('category');
  });

  it('toggles the filters panel', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.toggleFilters());
    expect(result.current.preferences.filtersOpen).toBe(true);

    act(() => result.current.toggleFilters());
    expect(result.current.preferences.filtersOpen).toBe(false);
  });

  it('sets and clears a filter, keeping the period', () => {
    const { result } = renderHook(() => useStatementPreferences());
    const period = createDefaultPeriod();

    act(() => result.current.setFilter('status', TransactionStatusMap.SETTLED));
    expect(result.current.preferences.filters).toEqual({ ...period, status: TransactionStatusMap.SETTLED });

    act(() => result.current.setFilter('status', undefined));
    expect(result.current.preferences.filters).toEqual(period);
  });

  it('drops the card id when the only-credit-card filter is set', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setFilter('credit_card_id', 'card-1'));
    act(() => result.current.setFilter('only_credit_card', true));

    expect(result.current.preferences.filters.only_credit_card).toBe(true);
    expect(result.current.preferences.filters.credit_card_id).toBeUndefined();
  });

  it('drops the only-credit-card filter when a card id is set', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setFilter('only_credit_card', true));
    act(() => result.current.setFilter('credit_card_id', 'card-1'));

    expect(result.current.preferences.filters.credit_card_id).toBe('card-1');
    expect(result.current.preferences.filters.only_credit_card).toBeUndefined();
  });

  it('moves the period forward and back, keeping the filters', () => {
    const { result } = renderHook(() => useStatementPreferences());
    const start = createDefaultPeriod().start_date;

    act(() => result.current.setFilter('direction', TransactionDirectionMap.IN));
    act(() => result.current.shiftPeriod(1));

    const shiftedStart = result.current.preferences.filters.start_date;
    expect(shiftedStart).not.toBe(start);
    expect(result.current.preferences.filters.direction).toBe(TransactionDirectionMap.IN);

    act(() => result.current.shiftPeriod(-1));
    expect(result.current.preferences.filters.start_date).toBe(start);
  });

  it('jumps straight to a chosen month, keeping the other filters', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.setPeriod({ year: 2024, month: 3 }));

    expect(result.current.preferences.filters).toEqual({
      ...monthRange(2024, 3),
      account_id: 'account-1',
    });
    expect(result.current.period).toEqual({ year: 2024, month: 3 });
  });

  it('ignores an impossible month instead of storing an invalid period', () => {
    const { result } = renderHook(() => useStatementPreferences());
    const period = createDefaultPeriod();

    act(() => result.current.setPeriod({ year: 2024, month: 13 }));

    expect(result.current.preferences.filters).toEqual(period);
  });

  it('rolls the year over when moving from january to december', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.shiftPeriod(-13));

    const filters = result.current.preferences.filters;
    expect(filters.start_date).toBe(
      monthRange(
        Number(filters.start_date.slice(0, 4)),
        Number(filters.start_date.slice(5, 7)),
      ).start_date,
    );
    expect(result.current.preferences.filters.account_id).toBe('account-1');
  });

  it('clears the filters but keeps the period', () => {
    const { result } = renderHook(() => useStatementPreferences());
    const period = createDefaultPeriod();

    act(() => result.current.setFilter('status', TransactionStatusMap.PENDING));
    act(() => result.current.setFilter('account_id', 'account-1'));
    act(() => result.current.clearFilters());

    expect(result.current.preferences.filters).toEqual(period);
  });

  it('starts in the cards view on a narrow screen', () => {
    const original = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: 360, configurable: true, writable: true });

    const { result } = renderHook(() => useStatementPreferences());

    expect(result.current.preferences.view).toBe('cards');
    Object.defineProperty(window, 'innerWidth', { value: original, configurable: true, writable: true });
  });

  it('shifts from the current month when the period has no start date', () => {
    const { result } = renderHook(() => useStatementPreferences());

    act(() => result.current.setFilter('start_date', ''));
    act(() => result.current.shiftPeriod(0));

    expect(result.current.preferences.filters.start_date).toBe(createDefaultPeriod().start_date);
  });

  it('restores the preferences from the storage, including the selected month', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        view: 'cards',
        grouping: 'category',
        filtersOpen: true,
        filters: { start_date: '2020-01-01', end_date: '2020-01-31', status: TransactionStatusMap.SETTLED },
      }),
    );

    const { result } = renderHook(() => useStatementPreferences());

    expect(result.current.preferences.view).toBe('cards');
    expect(result.current.preferences.grouping).toBe('category');
    expect(result.current.preferences.filtersOpen).toBe(true);
    expect(result.current.preferences.filters.status).toBe(TransactionStatusMap.SETTLED);
    expect(result.current.preferences.filters.start_date).toBe('2020-01-01');
    expect(result.current.preferences.filters.end_date).toBe('2020-01-31');
  });

  it.each([
    ['a missing period', { status: TransactionStatusMap.SETTLED }, { status: TransactionStatusMap.SETTLED }],
    ['a malformed date', { start_date: '2020-1-1', end_date: '2020-01-31' }, {}],
    ['an impossible date', { start_date: '2020-02-31', end_date: '2020-03-01' }, {}],
    ['an inverted period', { start_date: '2020-01-31', end_date: '2020-01-01' }, {}],
  ])('falls back to the current month for %s', (_label, filters, extra) => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, view: 'table', grouping: 'account', filtersOpen: false, filters }),
    );

    const { result } = renderHook(() => useStatementPreferences());

    expect(result.current.preferences.filters).toEqual({ ...createDefaultPeriod(), ...extra });
  });

  it('falls back to the defaults when the storage is corrupt', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 99 }));

    const { result } = renderHook(() => useStatementPreferences());

    expect(result.current.preferences.version).toBe(1);
    expect(result.current.preferences.filters).toEqual(createDefaultPeriod());
  });

  it('keeps a valid payload after a round trip through the serializer', () => {
    const preferences = {
      version: 1 as const,
      view: 'table' as const,
      grouping: 'account' as const,
      filtersOpen: false,
      filters: createDefaultPeriod(),
    };

    expect(deserializeStatementPreferences(JSON.stringify(preferences))).toEqual(preferences);
  });
});