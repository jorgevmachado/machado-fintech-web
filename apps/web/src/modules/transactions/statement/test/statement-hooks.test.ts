import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../enum';
import {
  formatClassification,
  formatDateOnly,
  formatDayLabel,
  groupStatementEntries,
  UNCLASSIFIED_GROUP_LABEL,
} from '../hooks/use-statement';
import {
  createDefaultPeriod,
  deserializeStatementPreferences,
  formatMonthLabel,
  formatYearLabel,
  isStatementGrouping,
  isStatementView,
  monthRange,
  shiftMonth,
  STATEMENT_GROUPINGS,
  STATEMENT_VIEWS,
  yearRange,
} from '../hooks/use-statement-preferences';
import { Statement } from '../schemas';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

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
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
    ...overrides,
  });
}

describe('statement date formatting', () => {
  it('formats the day label in the requested locale', () => {
    const value = new Date('2026-11-10T00:00:00.000Z');

    expect(formatDayLabel(value, 'pt-BR')).toBe('10/11/2026');
    expect(formatDayLabel(value, 'en-US')).toBe('11/10/2026');
  });

  it('defaults to pt-BR', () => {
    expect(formatDayLabel(new Date('2026-11-10T00:00:00.000Z'))).toBe('10/11/2026');
    expect(formatDateOnly(new Date('2026-11-10T00:00:00.000Z'))).toBe('10/11/2026');
  });

  it('does not shift the day when the machine timezone is behind UTC', () => {
    expect(formatDateOnly(new Date('2026-11-01T00:00:00.000Z'), 'en-US')).toBe('11/01/2026');
  });
});

describe('formatClassification', () => {
  it('joins the category and the subcategory', () => {
    expect(formatClassification({ category_name: 'Casa', subcategory_name: 'Mercado' }))
      .toBe('Casa › Mercado');
  });

  it('uses only the part that exists', () => {
    expect(formatClassification({ category_name: 'Casa' })).toBe('Casa');
    expect(formatClassification({ subcategory_name: 'Mercado' })).toBe('Mercado');
  });

  it('returns null when there is no classification', () => {
    expect(formatClassification({})).toBeNull();
  });
});

describe('groupStatementEntries by date', () => {
  it('groups consecutive entries that share the same day', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a' }),
        entry({ id: 'b' }),
        entry({ id: 'c', expected_on: new Date('2026-11-09T00:00:00.000Z') }),
      ],
      'date',
    );

    expect(groups.map((group) => group.items.map((item) => item.id))).toEqual([['a', 'b'], ['c']]);
  });

  it('keeps the keys unique when the same day appears twice', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a' }),
        entry({ id: 'b', expected_on: new Date('2026-11-09T00:00:00.000Z') }),
        entry({ id: 'c' }),
      ],
      'date',
    );

    expect(new Set(groups.map((group) => group.key)).size).toBe(groups.length);
  });

  it('returns no group for an empty statement', () => {
    expect(groupStatementEntries([], 'date')).toEqual([]);
  });
});

describe('groupStatementEntries by key', () => {
  it('groups by account and labels the group with the account name', () => {
    const groups = groupStatementEntries([entry(), entry({ id: 'b' })], 'account');

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ key: 'account-1', label: 'Conta corrente' });
    expect(groups[0]?.items).toHaveLength(2);
  });

  it('groups by category name', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', category_name: 'Casa' }),
        entry({ id: 'b', category_name: 'Transporte' }),
        entry({ id: 'c', category_name: 'Casa' }),
      ],
      'category',
    );

    expect(groups.map((group) => group.label)).toEqual(['Casa', 'Transporte']);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['a', 'c']);
  });

  it('sorts the groups by label', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', category_name: 'Transporte' }),
        entry({ id: 'b', category_name: 'Casa' }),
      ],
      'category',
    );

    expect(groups.map((group) => group.label)).toEqual(['Casa', 'Transporte']);
  });

  it('collects the entries without a classification in a trailing group', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', category_name: 'Casa' }),
        entry({ id: 'b' }),
      ],
      'category',
    );

    expect(groups.at(-1)).toMatchObject({ label: UNCLASSIFIED_GROUP_LABEL });
    expect(groups.at(-1)?.items.map((item) => item.id)).toEqual(['b']);
  });

  it('groups by subcategory and falls back to the unclassified label', () => {
    const groups = groupStatementEntries(
      [
        entry({
          id: 'a',
          category_name: 'Casa',
          subcategory_name: 'Mercado',
          subcategory: { id: 'sub-1', name: 'Mercado', order: 1, is_active: true, created_at: createdAt },
        }),
        entry({ id: 'b' }),
      ],
      'subcategory',
    );

    expect(groups[0]).toMatchObject({ key: 'sub-1', label: 'Casa › Mercado' });
    expect(groups.at(-1)).toMatchObject({ label: UNCLASSIFIED_GROUP_LABEL });
  });

  it('labels a subcategory without a classification as unclassified', () => {
    const groups = groupStatementEntries(
      [
        entry({
          id: 'a',
          subcategory: { id: 'sub-1', name: 'Mercado', order: 1, is_active: true, created_at: createdAt },
        }),
      ],
      'subcategory',
    );

    expect(groups[0]).toMatchObject({ key: 'sub-1', label: UNCLASSIFIED_GROUP_LABEL });
  });

  it('puts an entry without a subcategory in the unclassified group', () => {
    const groups = groupStatementEntries([entry({ id: 'b' })], 'subcategory');

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ label: UNCLASSIFIED_GROUP_LABEL });
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['b']);
  });
});

describe('groupStatementEntries totals', () => {
  it('sums inflows and outflows per account, so each group shows its own balance', () => {
    const otherAccount = { ...account, id: 'account-2', name: 'Poupança' };
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN }),
        entry({ id: 'b', value: 40, direction: TransactionDirectionMap.OUT }),
        entry({ id: 'c', value: 30, direction: TransactionDirectionMap.OUT }),
        entry({ id: 'd', value: 500, direction: TransactionDirectionMap.IN, account: otherAccount }),
      ],
      'account',
    );

    expect(groups.find((group) => group.key === 'account-1')?.totals).toEqual({ inflow: 100, outflow: 70 });
    expect(groups.find((group) => group.key === 'account-2')?.totals).toEqual({ inflow: 500, outflow: 0 });
  });

  it('sums inflows and outflows per category', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 200, direction: TransactionDirectionMap.IN, category_name: 'Salário' }),
        entry({ id: 'b', value: 80, direction: TransactionDirectionMap.OUT, category_name: 'Casa' }),
        entry({ id: 'c', value: 20, direction: TransactionDirectionMap.OUT, category_name: 'Casa' }),
      ],
      'category',
    );

    expect(groups.find((group) => group.label === 'Salário')?.totals).toEqual({ inflow: 200, outflow: 0 });
    expect(groups.find((group) => group.label === 'Casa')?.totals).toEqual({ inflow: 0, outflow: 100 });
  });

  it('sums the totals of each day when grouping by date', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN }),
        entry({ id: 'b', value: 25, direction: TransactionDirectionMap.OUT }),
        entry({ id: 'c', value: 60, direction: TransactionDirectionMap.OUT, expected_on: new Date('2026-11-09T00:00:00.000Z') }),
      ],
      'date',
    );

    expect(groups[0]?.totals).toEqual({ inflow: 100, outflow: 25 });
    expect(groups[1]?.totals).toEqual({ inflow: 0, outflow: 60 });
  });

  it('leaves canceled entries out of the totals but keeps them in the group', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN }),
        entry({ id: 'b', value: 999, direction: TransactionDirectionMap.OUT, status: TransactionStatusMap.CANCELED }),
      ],
      'account',
    );

    expect(groups[0]?.totals).toEqual({ inflow: 100, outflow: 0 });
    expect(groups[0]?.items).toHaveLength(2);
  });

  it('counts pending and settled entries alike in the totals', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.PENDING }),
        entry({ id: 'b', value: 150, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.SETTLED }),
      ],
      'account',
    );

    expect(groups[0]?.totals).toEqual({ inflow: 250, outflow: 0 });
  });

  it('includes the unclassified group totals', () => {
    const groups = groupStatementEntries(
      [entry({ id: 'a', value: 30, direction: TransactionDirectionMap.OUT })],
      'category',
    );

    expect(groups[0]).toMatchObject({ label: UNCLASSIFIED_GROUP_LABEL, totals: { inflow: 0, outflow: 30 } });
  });

  it('leaves an unknown direction out of both sides instead of guessing an outflow', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN }),
        // A API garante IN/OUT, mas somar no lado errado é pior do que não somar.
        entry({ id: 'b', value: 999, direction: 'SIDEWAYS' as never }),
      ],
      'account',
    );

    expect(groups[0]?.totals).toEqual({ inflow: 100, outflow: 0 });
  });

  it('keeps a negative value in the side it belongs to instead of dropping it', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, direction: TransactionDirectionMap.IN }),
        entry({ id: 'b', value: -40, direction: TransactionDirectionMap.OUT }),
      ],
      'account',
    );

    expect(groups[0]?.totals).toEqual({ inflow: 100, outflow: -40 });
  });

  it('totals a group made only of canceled entries as zero', () => {
    const groups = groupStatementEntries(
      [
        entry({ id: 'a', value: 100, status: TransactionStatusMap.CANCELED }),
        entry({ id: 'b', value: 70, status: TransactionStatusMap.CANCELED }),
      ],
      'date',
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]?.totals).toEqual({ inflow: 0, outflow: 0 });
    expect(groups[0]?.items).toHaveLength(2);
  });
});

describe('monthRange', () => {
  it('returns the first and the last day of the month', () => {
    expect(monthRange(2026, 11)).toEqual({ start_date: '2026-11-01', end_date: '2026-11-30' });
  });

  it('handles february in a leap year and in a common year', () => {
    expect(monthRange(2024, 2).end_date).toBe('2024-02-29');
    expect(monthRange(2026, 2).end_date).toBe('2026-02-28');
  });
});

describe('yearRange', () => {
  it('returns the first and the last day of the year', () => {
    expect(yearRange(2026)).toEqual({ start_date: '2026-01-01', end_date: '2026-12-31' });
  });

  it('never exceeds the 366 days the statement endpoint accepts', () => {
    const leap = yearRange(2024);
    const common = yearRange(2026);
    const days = (range: { start_date: string; end_date: string }) =>
      (Date.parse(range.end_date) - Date.parse(range.start_date)) / 86_400_000;

    expect(days(leap)).toBe(365);
    expect(days(common)).toBe(364);
  });
});

describe('shiftMonth', () => {
  it('moves forward and back inside the year', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 11, -1)).toEqual({ year: 2026, month: 10 });
  });

  it('rolls the year over in both directions', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });

  it('handles a jump larger than a year', () => {
    expect(shiftMonth(2026, 6, 14)).toEqual({ year: 2027, month: 8 });
  });
});

describe('formatMonthLabel', () => {
  it('formats the month the period starts on', () => {
    expect(formatMonthLabel('2026-11-01', 'pt-BR')).toBe('novembro de 2026');
    expect(formatMonthLabel('2026-11-01', 'en-US')).toBe('November 2026');
  });

  it('returns an empty label when the date is missing or malformed', () => {
    expect(formatMonthLabel(undefined)).toBe('');
    expect(formatMonthLabel('not-a-date')).toBe('');
    expect(formatMonthLabel('2026-13-01')).toBe('');
  });
});

describe('formatYearLabel', () => {
  it('reads the year out of the start date, whichever month it starts on', () => {
    expect(formatYearLabel('2026-01-01')).toBe('2026');
    expect(formatYearLabel('2026-11-30')).toBe('2026');
  });

  it('returns an empty label when the date is missing or malformed', () => {
    expect(formatYearLabel(undefined)).toBe('');
    expect(formatYearLabel('not-a-date')).toBe('');
    expect(formatYearLabel('2026-13-01')).toBe('');
  });
});

describe('createDefaultPeriod', () => {
  it('covers the current month', () => {
    const period = createDefaultPeriod();
    const now = new Date();

    expect(period).toEqual(monthRange(now.getFullYear(), now.getMonth() + 1));
  });
});

describe('isStatementView / isStatementGrouping', () => {
  it('accepts every supported value', () => {
    for (const view of STATEMENT_VIEWS) expect(isStatementView(view)).toBe(true);
    for (const grouping of STATEMENT_GROUPINGS) expect(isStatementGrouping(grouping)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isStatementView('grid')).toBe(false);
    expect(isStatementView(undefined)).toBe(false);
    expect(isStatementGrouping('day')).toBe(false);
    expect(isStatementGrouping(1)).toBe(false);
  });
});

describe('deserializeStatementPreferences', () => {
  const valid = {
    version: 1,
    view: 'table',
    grouping: 'account',
    filtersOpen: true,
    filters: { start_date: '2026-11-01', end_date: '2026-11-30' },
  };

  it('restores a valid payload', () => {
    const preferences = deserializeStatementPreferences(JSON.stringify(valid));

    expect(preferences).toMatchObject({ view: 'table', grouping: 'account', filtersOpen: true });
    expect(preferences.filters.direction).toBeUndefined();
  });

  it('restores the optional filters', () => {
    const preferences = deserializeStatementPreferences(
      JSON.stringify({
        ...valid,
        filters: {
          ...valid.filters,
          direction: TransactionDirectionMap.OUT,
          status: TransactionStatusMap.SETTLED,
          account_id: 'account-1',
          only_credit_card: true,
        },
      }),
    );

    expect(preferences.filters).toMatchObject({
      direction: TransactionDirectionMap.OUT,
      status: TransactionStatusMap.SETTLED,
      account_id: 'account-1',
      only_credit_card: true,
    });
  });

  it('restores a valid stored period, so the selected month survives a reload', () => {
    const preferences = deserializeStatementPreferences(
      JSON.stringify({ ...valid, filters: { start_date: '2020-01-01', end_date: '2020-01-31' } }),
    );

    expect(preferences.filters).toEqual({ start_date: '2020-01-01', end_date: '2020-01-31' });
  });

  it.each([
    ['a missing period', { status: TransactionStatusMap.SETTLED }],
    ['a malformed date', { start_date: '2020-1-1', end_date: '2020-01-31' }],
    ['an impossible date', { start_date: '2020-02-31', end_date: '2020-03-01' }],
    ['an inverted period', { start_date: '2020-01-31', end_date: '2020-01-01' }],
  ])('falls back to the current month for %s', (_label, filters) => {
    const preferences = deserializeStatementPreferences(JSON.stringify({ ...valid, filters }));

    expect(preferences.filters).toMatchObject(createDefaultPeriod());
  });

  it('rejects an unknown version', () => {
    expect(() => deserializeStatementPreferences(JSON.stringify({ ...valid, version: 2 })))
      .toThrow('Invalid statement preferences: version');
  });

  it('rejects an unknown view or grouping', () => {
    expect(() => deserializeStatementPreferences(JSON.stringify({ ...valid, view: 'grid' })))
      .toThrow('Invalid statement preferences: view');
    expect(() => deserializeStatementPreferences(JSON.stringify({ ...valid, grouping: 'day' })))
      .toThrow('Invalid statement preferences: grouping');
  });

  it('rejects a non boolean filtersOpen', () => {
    expect(() => deserializeStatementPreferences(JSON.stringify({ ...valid, filtersOpen: 'yes' })))
      .toThrow('Invalid statement preferences: filtersOpen');
  });

  it('rejects filters that are not an object', () => {
    expect(() => deserializeStatementPreferences(JSON.stringify({ ...valid, filters: [] })))
      .toThrow('Invalid statement preferences: filters');
  });

  it('rejects an unknown direction or status', () => {
    expect(() =>
      deserializeStatementPreferences(JSON.stringify({ ...valid, filters: { direction: 'SIDEWAYS' } })),
    ).toThrow('Invalid statement preferences: direction');
    expect(() =>
      deserializeStatementPreferences(JSON.stringify({ ...valid, filters: { status: 'LOST' } })),
    ).toThrow('Invalid statement preferences: status');
  });

  it('rejects an empty account_id or credit_card_id', () => {
    expect(() =>
      deserializeStatementPreferences(JSON.stringify({ ...valid, filters: { account_id: '  ' } })),
    ).toThrow('Invalid statement preferences: account_id');
    expect(() =>
      deserializeStatementPreferences(JSON.stringify({ ...valid, filters: { credit_card_id: '' } })),
    ).toThrow('Invalid statement preferences: credit_card_id');
  });

  it('rejects only_credit_card when it is not true', () => {
    expect(() =>
      deserializeStatementPreferences(JSON.stringify({ ...valid, filters: { only_credit_card: false } })),
    ).toThrow('Invalid statement preferences: only_credit_card');
  });

  it('rejects both credit card filters together', () => {
    expect(() =>
      deserializeStatementPreferences(
        JSON.stringify({
          ...valid,
          filters: { credit_card_id: 'card-1', only_credit_card: true },
        }),
      ),
    ).toThrow('Invalid statement preferences: credit card filters together');
  });
});