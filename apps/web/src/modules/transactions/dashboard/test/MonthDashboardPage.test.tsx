import { fireEvent, render, screen } from '@testing-library/react';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import MonthDashboardPage from '../pages/MonthDashboardPage';

import type { ReactNode } from 'react';

const previousMonth = jest.fn();
const nextMonth = jest.fn();
const refresh = jest.fn();

let statementState = {
  entries: [] as Statement[],
  isLoading: false,
  error: null as string | null,
  refresh,
};

let onboardingState = {
  status: 'unavailable' as 'loading' | 'ready' | 'unavailable',
  hasAccounts: false,
  hasActiveCategories: false,
};

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');

  return {
    ...actual,
    useUI: () => ({ locale: 'pt-BR' }),
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
    DonutChart: ({ data, emptyText }: { data: unknown[]; emptyText: string }) => (
      <div data-testid="donut" data-count={data.length}>
        {data.length === 0 ? emptyText : null}
      </div>
    ),
    Icon: ({ icon }: { icon: string }) => <span data-testid={`icon-${icon}`} />,
    Button: ({
      children,
      onClick,
      'aria-label': ariaLabel,
      iconLeft,
    }: {
      children?: ReactNode;
      onClick?: () => void;
      'aria-label'?: string;
      iconLeft?: string;
    }) => (
      <button type="button" onClick={onClick} aria-label={ariaLabel} data-icon={iconLeft}>
        {children}
      </button>
    ),
  };
});

jest.mock('../hooks/use-dashboard-month', () => ({
  __esModule: true,
  default: () => ({
    monthLabel: 'novembro de 2026',
    filters: { start_date: '2026-11-01', end_date: '2026-11-30' },
    previousMonth,
    nextMonth,
  }),
}));

jest.mock('../../statement/hooks/use-statement', () => ({
  __esModule: true,
  default: () => statementState,
}));

jest.mock('../hooks/use-dashboard-onboarding', () => ({
  __esModule: true,
  default: () => onboardingState,
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function entry(overrides: {
  id: string;
  name: string;
  value: number;
  direction?: typeof TransactionDirectionMap.IN | typeof TransactionDirectionMap.OUT;
  status?: typeof TransactionStatusMap.PENDING | typeof TransactionStatusMap.SETTLED;
  categoryName?: string;
}): Statement {
  return Statement.tryCreate({
    id: overrides.id,
    name: overrides.name,
    value: overrides.value,
    source: StatementSourceMap.TRANSACTION,
    status: overrides.status ?? TransactionStatusMap.SETTLED,
    account: { id: 'account-1', type: 'CHECKING' as const, name: 'Conta corrente', isActive: true, createdAt },
    direction: overrides.direction ?? TransactionDirectionMap.OUT,
    expected_on: new Date('2026-11-10T00:00:00.000Z'),
    category_name: overrides.categoryName,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  statementState = { entries: [], isLoading: false, error: null, refresh };
  onboardingState = { status: 'unavailable', hasAccounts: false, hasActiveCategories: false };
});

describe('<MonthDashboardPage />', () => {
  it('renders the skeleton while the statement loads', () => {
    statementState = { ...statementState, isLoading: true };

    render(<MonthDashboardPage />);

    expect(screen.getByLabelText('transactions.dashboard.loading')).toBeInTheDocument();
  });

  it('renders the error card and retries on demand', () => {
    statementState = { ...statementState, error: 'transactions.statement.error.load' };

    render(<MonthDashboardPage />);

    expect(screen.getByText('transactions.dashboard.error.title')).toBeInTheDocument();
    expect(screen.getByText('transactions.statement.error.load')).toBeInTheDocument();

    fireEvent.click(screen.getByText('transactions.dashboard.error.retry'));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('renders the month header with the translated month label and both month buttons', () => {
    render(<MonthDashboardPage />);

    expect(screen.getByText('novembro de 2026')).toBeInTheDocument();
    expect(screen.getByLabelText('transactions.dashboard.previous_month')).toBeInTheDocument();
    expect(screen.getByLabelText('transactions.dashboard.next_month')).toBeInTheDocument();
  });

  it('moves the month when the header buttons are used', () => {
    render(<MonthDashboardPage />);

    fireEvent.click(screen.getByLabelText('transactions.dashboard.previous_month'));
    expect(previousMonth).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('transactions.dashboard.next_month'));
    expect(nextMonth).toHaveBeenCalledTimes(1);
  });

  it('renders the summary indicators and the three charts for the month', () => {
    statementState = {
      ...statementState,
      entries: [
        entry({ id: 'in', name: 'Salário', value: 1000, direction: TransactionDirectionMap.IN }),
        entry({ id: 'out', name: 'Mercado', value: 200, categoryName: 'Alimentação' }),
      ],
    };

    render(<MonthDashboardPage />);

    expect(screen.getByLabelText('transactions.dashboard.summary.section_label')).toBeInTheDocument();
    expect(screen.getAllByTestId('donut')).toHaveLength(3);
  });

  it('shows the empty text inside each chart when the month has no entries at all', () => {
    render(<MonthDashboardPage />);

    expect(screen.getByText('transactions.dashboard.category_chart.empty')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.account_chart.empty')).toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.inflow_account_chart.empty')).toBeInTheDocument();
  });

  it('fills the inflow chart and empties only the outflow ones on a month of inflows', () => {
    statementState = {
      ...statementState,
      entries: [entry({ id: 'in', name: 'Salário', value: 1000, direction: TransactionDirectionMap.IN })],
    };

    render(<MonthDashboardPage />);

    const donuts = screen.getAllByTestId('donut');
    expect(donuts.map((donut) => donut.getAttribute('data-count'))).toEqual(['0', '0', '1']);
    expect(screen.queryByText('transactions.dashboard.inflow_account_chart.empty')).not.toBeInTheDocument();
    expect(screen.getByText('transactions.dashboard.account_chart.empty')).toBeInTheDocument();
  });

  it('fills both outflow charts and empties the inflow one on a month of outflows', () => {
    statementState = {
      ...statementState,
      entries: [entry({ id: 'out', name: 'Mercado', value: 200, categoryName: 'Alimentação' })],
    };

    render(<MonthDashboardPage />);

    const donuts = screen.getAllByTestId('donut');
    expect(donuts.map((donut) => donut.getAttribute('data-count'))).toEqual(['1', '1', '0']);
    expect(screen.getByText('transactions.dashboard.inflow_account_chart.empty')).toBeInTheDocument();
  });

  it('shows the onboarding guide when the base registration is incomplete', () => {
    onboardingState = { status: 'ready', hasAccounts: true, hasActiveCategories: false };

    render(<MonthDashboardPage />);

    expect(screen.getByText('transactions.dashboard.onboarding.title')).toBeInTheDocument();
  });

  it('hides the onboarding guide once every step is done', () => {
    onboardingState = { status: 'ready', hasAccounts: true, hasActiveCategories: true };
    statementState = {
      ...statementState,
      entries: [entry({ id: 'out', name: 'Mercado', value: 200 })],
    };

    render(<MonthDashboardPage />);

    expect(screen.queryByText('transactions.dashboard.onboarding.title')).not.toBeInTheDocument();
  });

  it('keeps the onboarding hidden while the onboarding state is unavailable', () => {
    render(<MonthDashboardPage />);

    expect(screen.queryByText('transactions.dashboard.onboarding.title')).not.toBeInTheDocument();
  });

  it('always renders the shortcuts block', () => {
    render(<MonthDashboardPage />);

    expect(screen.getByText('transactions.dashboard.shortcuts.title')).toBeInTheDocument();
  });

});
