import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import {
  breakdownFlow,
  breakdownInflow,
  breakdownOutflow,
  DASHBOARD_BREAKDOWN_LIMIT,
  DASHBOARD_PENDING_LIMIT,
  shareOf,
  splitPending,
  summarizeMonth,
  toDateOnly,
  todayDateOnly,
} from '../hooks/use-dashboard-summary';

import type { Statement as StatementType } from '../../statement/schemas';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function entry(overrides: {
  id?: string;
  name?: string;
  value?: number;
  direction?: typeof TransactionDirectionMap.IN | typeof TransactionDirectionMap.OUT;
  status?: typeof TransactionStatusMap.PENDING | typeof TransactionStatusMap.SETTLED | typeof TransactionStatusMap.CANCELED;
  expectedOn?: string;
  accountName?: string;
  categoryName?: string;
}): StatementType {
  return Statement.tryCreate({
    id: overrides.id ?? 'entry-1',
    name: overrides.name ?? 'Mercado',
    value: overrides.value ?? 100,
    source: StatementSourceMap.TRANSACTION,
    status: overrides.status ?? TransactionStatusMap.PENDING,
    account: {
      id: 'account-1',
      type: 'CHECKING' as const,
      name: overrides.accountName ?? 'Conta corrente',
      isActive: true,
      createdAt,
    },
    direction: overrides.direction ?? TransactionDirectionMap.OUT,
    expected_on: new Date(`${overrides.expectedOn ?? '2026-11-10'}T00:00:00.000Z`),
    category_name: overrides.categoryName,
  });
}

describe('toDateOnly', () => {
  it('reads a UTC-midnight Date without shifting the day', () => {
    // `reviveDateOnly` cria a data em meia-noite UTC: ler em horário local, num
    // fuso negativo, devolveria o dia anterior.
    expect(toDateOnly(new Date('2026-11-10T00:00:00.000Z'))).toBe('2026-11-10');
  });

  it('pads month and day with a leading zero', () => {
    expect(toDateOnly(new Date('2026-01-05T00:00:00.000Z'))).toBe('2026-01-05');
  });
});

describe('todayDateOnly', () => {
  it('builds the local calendar day, never the UTC one', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 10, 9, 23, 30));

    expect(todayDateOnly()).toBe('2026-11-09');

    jest.useRealTimers();
  });
});

describe('shareOf', () => {
  it('returns 0 when there is no whole', () => {
    expect(shareOf(0, 0)).toBe(0);
  });

  it('never exceeds 1', () => {
    expect(shareOf(5, 2)).toBe(1);
  });

  it('divides when the whole is positive', () => {
    expect(shareOf(1, 4)).toBe(0.25);
  });
});

describe('summarizeMonth', () => {
  it('sums pending and settled into the expected totals and only settled into the settled ones', () => {
    const summary = summarizeMonth([
      entry({ id: 'in-settled', value: 500, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.SETTLED }),
      entry({ id: 'in-pending', value: 100, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.PENDING }),
      entry({ id: 'out-settled', value: 200, status: TransactionStatusMap.SETTLED }),
      entry({ id: 'out-pending', value: 50, status: TransactionStatusMap.PENDING }),
    ]);

    expect(summary).toEqual({
      inflow: 600,
      outflow: 250,
      expectedResult: 350,
      settledInflow: 500,
      settledOutflow: 200,
      settledResult: 300,
      settledCount: 2,
      activeCount: 4,
    });
  });

  it('leaves an unknown direction out of both totals', () => {
    const summary = summarizeMonth([
      entry({ id: 'in', value: 100, direction: TransactionDirectionMap.IN }),
      entry({ id: 'out', value: 40 }),
      entry({ id: 'unknown', value: 999, direction: 'SIDEWAYS' as never }),
    ]);

    // Somar no lado errado é pior do que não somar.
    expect(summary.inflow).toBe(100);
    expect(summary.outflow).toBe(40);
    expect(summary.activeCount).toBe(3);
  });

  it('leaves canceled entries out of every total and count', () => {
    const summary = summarizeMonth([
      entry({ id: 'canceled', value: 900, status: TransactionStatusMap.CANCELED }),
      entry({ id: 'kept', value: 10, status: TransactionStatusMap.SETTLED }),
    ]);

    expect(summary.outflow).toBe(10);
    expect(summary.activeCount).toBe(1);
    expect(summary.settledCount).toBe(1);
  });

  it('returns zeros for a month with only canceled entries', () => {
    const summary = summarizeMonth([entry({ status: TransactionStatusMap.CANCELED })]);

    expect(summary).toEqual({
      inflow: 0,
      outflow: 0,
      expectedResult: 0,
      settledInflow: 0,
      settledOutflow: 0,
      settledResult: 0,
      settledCount: 0,
      activeCount: 0,
    });
  });

  it('returns zeros for an empty month', () => {
    expect(summarizeMonth([]).activeCount).toBe(0);
  });
});

describe('splitPending', () => {
  it('splits pending entries by the expected date against today, today being upcoming', () => {
    const { overdue, upcoming } = splitPending(
      [
        entry({ id: 'past', expectedOn: '2026-11-09' }),
        entry({ id: 'today', expectedOn: '2026-11-10' }),
        entry({ id: 'future', expectedOn: '2026-11-11' }),
      ],
      '2026-11-10',
    );

    expect(overdue.items.map((item) => item.id)).toEqual(['past']);
    expect(upcoming.items.map((item) => item.id)).toEqual(['today', 'future']);
  });

  it('ignores entries that are not pending', () => {
    const { overdue, upcoming } = splitPending(
      [entry({ status: TransactionStatusMap.SETTLED }), entry({ status: TransactionStatusMap.CANCELED })],
      '2026-11-10',
    );

    expect(overdue.items).toHaveLength(0);
    expect(upcoming.items).toHaveLength(0);
  });

  it('sorts each group by expected date and then by name', () => {
    const { upcoming } = splitPending(
      [
        entry({ id: 'b', name: 'B', expectedOn: '2026-11-12' }),
        entry({ id: 'a', name: 'A', expectedOn: '2026-11-12' }),
        entry({ id: 'earlier', name: 'Z', expectedOn: '2026-11-11' }),
      ],
      '2026-11-10',
    );

    expect(upcoming.items.map((item) => item.id)).toEqual(['earlier', 'a', 'b']);
  });

  it('cuts each group at the limit and reports how many were left out', () => {
    const entries = Array.from({ length: DASHBOARD_PENDING_LIMIT + 2 }, (_, index) =>
      entry({ id: `pending-${index}`, expectedOn: '2026-11-12' }),
    );

    const { upcoming } = splitPending(entries, '2026-11-10');

    expect(upcoming.items).toHaveLength(DASHBOARD_PENDING_LIMIT);
    expect(upcoming.remaining).toBe(2);
  });

  it('reports no remainder when the group fits', () => {
    const { upcoming } = splitPending([entry({ expectedOn: '2026-11-12' })], '2026-11-10');

    expect(upcoming.remaining).toBe(0);
  });
});

describe('breakdownOutflow', () => {
  const labels = { unclassified: 'Sem classificação', others: 'Outras' };

  it('groups outflows by category, descending by total', () => {
    const { slices, total } = breakdownOutflow(
      [
        entry({ id: '1', value: 300, categoryName: 'Mercado' }),
        entry({ id: '2', value: 100, categoryName: 'Transporte' }),
        entry({ id: '3', value: 50, categoryName: 'Mercado' }),
      ],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(total).toBe(450);
    expect(slices.map((slice) => [slice.label, slice.value])).toEqual([
      ['Mercado', 350],
      ['Transporte', 100],
    ]);
  });

  it('groups outflows by account name', () => {
    const { slices } = breakdownOutflow(
      [
        entry({ id: '1', value: 100, accountName: 'Conta corrente' }),
        entry({ id: '2', value: 300, accountName: 'Poupança' }),
      ],
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices.map((slice) => slice.label)).toEqual(['Poupança', 'Conta corrente']);
  });

  it('sums entries without a category under the unclassified label', () => {
    const { slices } = breakdownOutflow(
      [entry({ value: 100 })],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices[0]?.label).toBe('Sem classificação');
  });

  it('leaves inflows and canceled entries out', () => {
    const { total } = breakdownOutflow(
      [
        entry({ id: 'in', value: 500, direction: TransactionDirectionMap.IN }),
        entry({ id: 'canceled', value: 500, status: TransactionStatusMap.CANCELED }),
      ],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(total).toBe(0);
  });

  it('folds every group past the limit into a single muted Others slice, always last', () => {
    const entries = Array.from({ length: DASHBOARD_BREAKDOWN_LIMIT + 2 }, (_, index) =>
      entry({ id: `e-${index}`, value: 100 - index, categoryName: `Categoria ${index}` }),
    );

    const { slices } = breakdownOutflow(
      entries,
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices).toHaveLength(DASHBOARD_BREAKDOWN_LIMIT + 1);
    const last = slices.at(-1);
    expect(last).toMatchObject({ id: '__others__', label: 'Outras', muted: true });
  });

  it('does not add the Others slice when every group fits', () => {
    const { slices } = breakdownOutflow(
      [entry({ categoryName: 'Mercado' })],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices.every((slice) => slice.muted !== true)).toBe(true);
  });

  it('breaks a tie on the total by the label, so the order is stable', () => {
    const { slices } = breakdownOutflow(
      [
        entry({ id: '1', value: 100, categoryName: 'Zebra' }),
        entry({ id: '2', value: 100, categoryName: 'Alfa' }),
      ],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices.map((slice) => slice.label)).toEqual(['Alfa', 'Zebra']);
  });

  it('returns no slices for an empty month', () => {
    const { slices, total } = breakdownOutflow(
      [],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices).toEqual([]);
    expect(total).toBe(0);
  });
});

describe('breakdownInflow', () => {
  const labels = { unclassified: 'Sem classificação', others: 'Outras' };

  it('groups inflows by account, descending by total', () => {
    const { slices, total } = breakdownInflow(
      [
        entry({ id: '1', value: 1000, direction: TransactionDirectionMap.IN, accountName: 'Conta corrente' }),
        entry({ id: '2', value: 3000, direction: TransactionDirectionMap.IN, accountName: 'Poupança' }),
        entry({ id: '3', value: 500, direction: TransactionDirectionMap.IN, accountName: 'Conta corrente' }),
      ],
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(total).toBe(4500);
    expect(slices.map((slice) => [slice.label, slice.value])).toEqual([
      ['Poupança', 3000],
      ['Conta corrente', 1500],
    ]);
  });

  it('leaves outflows out, so a month of spending yields an empty inflow chart', () => {
    const { slices, total } = breakdownInflow(
      [
        entry({ id: 'out', value: 500, direction: TransactionDirectionMap.OUT }),
        entry({ id: 'out-2', value: 200, direction: TransactionDirectionMap.OUT }),
      ],
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices).toEqual([]);
    expect(total).toBe(0);
  });

  it('leaves canceled inflows out but counts pending and settled ones', () => {
    const { slices, total } = breakdownInflow(
      [
        entry({ id: 'pending', value: 100, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.PENDING }),
        entry({ id: 'settled', value: 200, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.SETTLED }),
        entry({ id: 'canceled', value: 900, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.CANCELED }),
      ],
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(total).toBe(300);
    expect(slices).toHaveLength(1);
    expect(slices[0]?.value).toBe(300);
  });

  it('folds accounts past the limit into a single muted Others slice, always last', () => {
    const entries = Array.from({ length: DASHBOARD_BREAKDOWN_LIMIT + 2 }, (_, index) =>
      entry({
        id: `e-${index}`,
        value: 1000 - index,
        direction: TransactionDirectionMap.IN,
        accountName: `Conta ${index}`,
      }),
    );

    const { slices, total } = breakdownInflow(
      entries,
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices).toHaveLength(DASHBOARD_BREAKDOWN_LIMIT + 1);
    expect(slices.at(-1)).toMatchObject({ id: '__others__', label: 'Outras', muted: true });
    // O total do centro do donut soma também o que dobrou em `Outras`.
    expect(total).toBe(slices.reduce((sum, slice) => sum + slice.value, 0));
  });

  it('groups inflows by category under the unclassified label when the entry has none', () => {
    const { slices } = breakdownInflow(
      [entry({ value: 100, direction: TransactionDirectionMap.IN })],
      'category',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(slices[0]?.label).toBe('Sem classificação');
  });
});

describe('breakdownFlow', () => {
  const labels = { unclassified: 'Sem classificação', others: 'Outras' };

  it('keeps inflows and outflows apart when the same month has both', () => {
    const entries = [
      entry({ id: 'in', value: 1000, direction: TransactionDirectionMap.IN, accountName: 'Conta corrente' }),
      entry({ id: 'out', value: 400, direction: TransactionDirectionMap.OUT, accountName: 'Conta corrente' }),
    ];

    const inflow = breakdownFlow(
      entries,
      TransactionDirectionMap.IN,
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );
    const outflow = breakdownFlow(
      entries,
      TransactionDirectionMap.OUT,
      'account',
      DASHBOARD_BREAKDOWN_LIMIT,
      labels.unclassified,
      labels.others,
    );

    expect(inflow.total).toBe(1000);
    expect(outflow.total).toBe(400);
  });
});
