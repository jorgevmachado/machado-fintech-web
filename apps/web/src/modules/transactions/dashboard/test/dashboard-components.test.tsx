import { render, screen } from '@testing-library/react';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import DashboardBreakdownChart from '../components/breakdown-chart/DashboardBreakdownChart';
import DashboardOnboarding from '../components/onboarding/DashboardOnboarding';
import DashboardPending from '../components/pending/DashboardPending';
import DashboardShortcuts from '../components/shortcuts/DashboardShortcuts';
import DashboardSummary from '../components/summary/DashboardSummary';
import { DASHBOARD_PENDING_LIMIT, summarizeMonth } from '../hooks/use-dashboard-summary';

import type { PendingGroup } from '../hooks/use-dashboard-summary';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');

  return {
    ...actual,
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
    DonutChart: ({
      data,
      emptyText,
      valueFormatter,
      totalLabel,
    }: {
      data: unknown[];
      emptyText: string;
      valueFormatter: (value: number) => string;
      totalLabel: string;
    }) => (
      <div data-testid="donut" data-count={data.length}>
        {data.length === 0 ? emptyText : null}
        <span data-testid="donut-formatted">{valueFormatter(100)}</span>
        <span data-testid="donut-total">{totalLabel}</span>
      </div>
    ),
    Icon: ({ icon }: { icon: string }) => <span data-testid={`icon-${icon}`} />,
  };
});

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function entry(overrides: {
  id: string;
  name?: string;
  value?: number;
  direction?: typeof TransactionDirectionMap.IN | typeof TransactionDirectionMap.OUT;
  status?: typeof TransactionStatusMap.PENDING | typeof TransactionStatusMap.SETTLED;
}): Statement {
  return Statement.tryCreate({
    id: overrides.id,
    name: overrides.name ?? 'Mercado',
    value: overrides.value ?? 100,
    source: StatementSourceMap.TRANSACTION,
    status: overrides.status ?? TransactionStatusMap.PENDING,
    account: { id: 'account-1', type: 'CHECKING' as const, name: 'Conta corrente', isActive: true, createdAt },
    direction: overrides.direction ?? TransactionDirectionMap.OUT,
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
  });
}

function group(items: Statement[], remaining = 0): PendingGroup {
  return { items, remaining };
}

describe('<DashboardBreakdownChart />', () => {
  it('passes the slices and the empty text to the donut', () => {
    const { rerender } = render(
      <DashboardBreakdownChart
        title="Gastos por categoria"
        description="Saídas do mês"
        slices={[{ id: 'mercado', label: 'Mercado', value: 100 }]}
        totalOutflow={100}
        emptyText="Nenhum gasto neste mês"
        centerLabel="Total"
        icon="chart-line"
        locale="pt-BR"
      />,
    );

    expect(screen.getByTestId('donut')).toHaveAttribute('data-count', '1');
    expect(screen.queryByText('Nenhum gasto neste mês')).not.toBeInTheDocument();

    rerender(
      <DashboardBreakdownChart
        title="Gastos por categoria"
        description="Saídas do mês"
        slices={[]}
        totalOutflow={0}
        emptyText="Nenhum gasto neste mês"
        centerLabel="Total"
        icon="chart-line"
        locale="pt-BR"
      />,
    );

    expect(screen.getByText('Nenhum gasto neste mês')).toBeInTheDocument();
  });

  it('renders the title, the description and the icon', () => {
    render(
      <DashboardBreakdownChart
        title="Saídas por conta"
        description="De onde sai o dinheiro"
        slices={[]}
        totalOutflow={0}
        emptyText="Nenhuma saída"
        centerLabel="Total"
        icon="landmark"
        locale="pt-BR"
      />,
    );

    expect(screen.getByText('Saídas por conta')).toBeInTheDocument();
    expect(screen.getByText('De onde sai o dinheiro')).toBeInTheDocument();
    expect(screen.getByTestId('icon-landmark')).toBeInTheDocument();
  });

  it('formats the slice values and the total with the UI locale', () => {
    render(
      <DashboardBreakdownChart
        title="Saídas por conta"
        description="De onde sai o dinheiro"
        slices={[]}
        totalOutflow={1234.5}
        emptyText="Nenhuma saída"
        centerLabel="Total"
        icon="landmark"
        locale="pt-BR"
      />,
    );

    expect(screen.getByTestId('donut-formatted')).toHaveTextContent(/100/);
    expect(screen.getByTestId('donut-total')).toHaveTextContent(/1\.234,50/);
  });
});

describe('<DashboardPending />', () => {
  it('renders both groups with their counts and rows', () => {
    render(
      <DashboardPending
        overdue={group([entry({ id: 'late', name: 'Aluguel', value: 1500 })])}
        upcoming={group([entry({ id: 'soon', name: 'Internet', value: 120 })])}
        locale="pt-BR"
      />,
    );

    expect(screen.getByText('transactions.dashboard.pending.overdue')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.pending.upcoming')).toBeInTheDocument();

    expect(screen.getByText('Aluguel')).toBeInTheDocument();
    expect(screen.getByText('Internet')).toBeInTheDocument();
  });

  it('renders the empty text for a group without items', () => {
    render(
      <DashboardPending overdue={group([])} upcoming={group([])} locale="pt-BR" />,
    );

    expect(screen.getByText('transactions.dashboard.pending.empty_overdue')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.pending.empty_upcoming')).toBeInTheDocument();
  });

  it('reports the remaining entries past the limit', () => {
    const items = Array.from({ length: DASHBOARD_PENDING_LIMIT }, (_, index) =>
      entry({ id: `pending-${index}` }),
    );

    render(
      <DashboardPending overdue={group([])} upcoming={group(items, 3)} locale="pt-BR" />,
    );

    expect(screen.getByText(/transactions\.dashboard\.pending\.more/)).toBeInTheDocument();
    expect(screen.getByText(/"remaining":3/)).toBeInTheDocument();
  });

  it('does not report a remainder when the group fits', () => {
    render(
      <DashboardPending
        overdue={group([])}
        upcoming={group([entry({ id: 'only' })])}
        locale="pt-BR"
      />,
    );

    expect(screen.queryByText(/transactions\.dashboard\.pending\.more/)).not.toBeInTheDocument();
  });

  it('links every pending row to the statement', () => {
    render(
      <DashboardPending
        overdue={group([entry({ id: 'late' })])}
        upcoming={group([])}
        locale="pt-BR"
      />,
    );

    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/transaction');
  });

  it('marks inflows with a plus sign', () => {
    render(
      <DashboardPending
        overdue={group([entry({ id: 'in', name: 'Salário', direction: TransactionDirectionMap.IN })])}
        upcoming={group([])}
        locale="pt-BR"
      />,
    );

    expect(screen.getByText(/\+/)).toBeInTheDocument();
  });
});

describe('<DashboardOnboarding />', () => {
  it('renders the three steps with the progress counter', () => {
    render(
      <DashboardOnboarding hasAccounts hasActiveCategories={false} hasTransactions={false} />,
    );

    expect(screen.getByText('transactions.dashboard.onboarding.title')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(/transactions\.dashboard\.onboarding\.progress/)).toBeInTheDocument();
  });

  it('returns nothing when every step is done', () => {
    const { container } = render(
      <DashboardOnboarding hasAccounts hasActiveCategories hasTransactions />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('links the pending steps to their screens and marks the done one', () => {
    render(
      <DashboardOnboarding hasAccounts={false} hasActiveCategories hasTransactions={false} />,
    );

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/account', '/transaction']);
  });
});

describe('<DashboardShortcuts />', () => {
  it('renders one link per destination', () => {
    render(<DashboardShortcuts />);

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/transaction',
      '/category',
      '/credit-card',
      '/receipt',
    ]);
  });

  it('renders the translated title and each shortcut label', () => {
    render(<DashboardShortcuts />);

    expect(screen.getByText('transactions.dashboard.shortcuts.title')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.shortcuts.statement')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.shortcuts.card')).toBeInTheDocument();
  });
});

describe('<DashboardSummary />', () => {
  it('renders the four indicator cards with the expected values', () => {
    const summary = summarizeMonth([
      entry({ id: 'in', value: 1000, direction: TransactionDirectionMap.IN, status: TransactionStatusMap.SETTLED }),
      entry({ id: 'out', value: 250, status: TransactionStatusMap.SETTLED }),
    ]);

    render(<DashboardSummary summary={summary} locale="pt-BR" />);

    expect(screen.getByLabelText('transactions.dashboard.summary.section_label')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.summary.expected_result')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.summary.inflow')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.summary.outflow')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.summary.settlement')).toBeInTheDocument();
  });

  it('renders the settlement progress with its value', () => {
    const summary = summarizeMonth([
      entry({ id: 'in', status: TransactionStatusMap.SETTLED }),
      entry({ id: 'out', status: TransactionStatusMap.PENDING }),
    ]);

    render(<DashboardSummary summary={summary} locale="pt-BR" />);

    const progress = screen.getByRole('progressbar');
    expect(progress).toHaveAttribute('aria-valuenow', '50');
  });

  it('renders the flow meters for inflow and outflow', () => {
    const summary = summarizeMonth([entry({ id: 'in', direction: TransactionDirectionMap.IN })]);

    render(<DashboardSummary summary={summary} locale="pt-BR" />);

    expect(screen.getAllByRole('meter')).toHaveLength(2);
  });
});
