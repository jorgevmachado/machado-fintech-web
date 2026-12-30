import { fireEvent, render, screen } from '@testing-library/react';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import MonthDashboardPage from '../pages/MonthDashboardPage';

import type { ReactNode } from 'react';

const previousPeriod = jest.fn();
const nextPeriod = jest.fn();
const setPeriod = jest.fn();
const setMode = jest.fn();
const refresh = jest.fn();

/** Estado que o mock do hook do período devolve; os testes trocam o modo por aqui. */
let periodState = {
  mode: 'year' as 'year' | 'month',
  setMode,
  periodLabel: '2026',
  period: { year: 2026, month: 11 },
  filters: { start_date: '2026-01-01', end_date: '2026-12-31' },
  previousPeriod,
  nextPeriod,
  setPeriod,
};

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

const clearFilters = jest.fn();
const setFilter = jest.fn();

/** Estado que o mock do hook de filtros devolve; os testes trocam os filtros por aqui. */
let dashboardFiltersState = {
  filters: {} as Record<string, string>,
  setFilter,
  clearFilters,
  hasActiveFilters: false,
  accounts: [] as Array<{ label: string; value: string }>,
  categories: [] as Array<{ label: string; value: string }>,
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

jest.mock('../hooks/use-dashboard-period', () => ({
  __esModule: true,
  default: () => periodState,
}));

jest.mock('../hooks/use-dashboard-filters', () => ({
  __esModule: true,
  ...jest.requireActual('../hooks/use-dashboard-filters'),
  default: () => dashboardFiltersState,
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
  periodState = {
    mode: 'year',
    setMode,
    periodLabel: '2026',
    period: { year: 2026, month: 11 },
    filters: { start_date: '2026-01-01', end_date: '2026-12-31' },
    previousPeriod,
    nextPeriod,
    setPeriod,
  };
  dashboardFiltersState = {
    filters: {},
    setFilter,
    clearFilters,
    hasActiveFilters: false,
    accounts: [],
    categories: [],
  };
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

  it('renders the header with the period label and both period buttons', () => {
    render(<MonthDashboardPage />);

    // O título é o rótulo do período; "2026" também aparece nas datas das
    // pendências, então a asserção vai pelo heading.
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('2026');
    expect(screen.getByLabelText('transactions.dashboard.previous_month')).toBeInTheDocument();
    expect(screen.getByLabelText('transactions.dashboard.next_month')).toBeInTheDocument();
  });

  it('offers the yearly and monthly modes, marking the yearly one as the current', () => {
    render(<MonthDashboardPage />);

    const group = screen.getByRole('group', { name: 'transactions.dashboard.mode.label' });
    const yearly = screen.getByRole('button', { name: 'transactions.dashboard.mode.year' });
    const monthly = screen.getByRole('button', { name: 'transactions.dashboard.mode.month' });

    expect(group).toContainElement(yearly);
    expect(group).toContainElement(monthly);
    expect(yearly).toHaveAttribute('aria-pressed', 'true');
    expect(monthly).toHaveAttribute('aria-pressed', 'false');
  });

  it('marks the monthly mode as the current one when the hook reports it', () => {
    periodState = { ...periodState, mode: 'month', periodLabel: 'novembro de 2026' };

    render(<MonthDashboardPage />);

    expect(screen.getByRole('button', { name: 'transactions.dashboard.mode.year' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'transactions.dashboard.mode.month' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('novembro de 2026')).toBeInTheDocument();
  });

  it('asks for the chosen mode when a mode button is pressed', () => {
    render(<MonthDashboardPage />);

    fireEvent.click(screen.getByRole('button', { name: 'transactions.dashboard.mode.month' }));

    expect(setMode).toHaveBeenCalledWith('month');
  });

  it('hides the month select in the yearly mode and shows it in the monthly one', () => {
    const { rerender } = render(<MonthDashboardPage />);

    expect(screen.queryByRole('combobox', { name: 'transactions.period.month_label' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'transactions.period.year_label' })).toBeInTheDocument();

    periodState = { ...periodState, mode: 'month' };
    rerender(<MonthDashboardPage />);

    expect(screen.getByRole('combobox', { name: 'transactions.period.month_label' })).toBeInTheDocument();
  });

  it('moves the period when the header buttons are used', () => {
    render(<MonthDashboardPage />);

    fireEvent.click(screen.getByLabelText('transactions.dashboard.previous_month'));
    expect(previousPeriod).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('transactions.dashboard.next_month'));
    expect(nextPeriod).toHaveBeenCalledTimes(1);
  });

  it('offers the year select next to the arrows in the yearly mode, with the selected year', () => {
    render(<MonthDashboardPage />);

    expect(screen.getByRole('combobox', { name: 'transactions.period.year_label' })).toHaveTextContent('2026');
    // As setas continuam disponíveis para o ano vizinho.
    expect(screen.getByLabelText('transactions.dashboard.previous_month')).toBeInTheDocument();
    expect(screen.getByLabelText('transactions.dashboard.next_month')).toBeInTheDocument();
  });

  it('offers the month and the year selects in the monthly mode, with the selected period', () => {
    periodState = { ...periodState, mode: 'month' };

    render(<MonthDashboardPage />);

    expect(screen.getByRole('combobox', { name: 'transactions.period.month_label' })).toHaveTextContent('transactions.series.month.11');
    expect(screen.getByRole('combobox', { name: 'transactions.period.year_label' })).toHaveTextContent('2026');
  });

  it('jumps straight to the chosen month in the monthly mode, keeping the year', () => {
    periodState = { ...periodState, mode: 'month' };

    render(<MonthDashboardPage />);

    fireEvent.click(screen.getByRole('combobox', { name: 'transactions.period.month_label' }));
    // A lista seleciona no `mousedown` (o `blur` do gatilho fecharia antes do `click`).
    fireEvent.mouseDown(screen.getByRole('option', { name: 'transactions.series.month.3' }));

    expect(setPeriod).toHaveBeenCalledWith({ year: 2026, month: 3 });
  });

  it('jumps straight to the chosen year, keeping the month', () => {
    render(<MonthDashboardPage />);

    fireEvent.click(screen.getByRole('combobox', { name: 'transactions.period.year_label' }));
    fireEvent.mouseDown(screen.getByRole('option', { name: '2024' }));

    expect(setPeriod).toHaveBeenCalledWith({ year: 2024, month: 11 });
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

  it('keeps the filters panel closed until the filter button is pressed', () => {
    render(<MonthDashboardPage />);

    expect(screen.queryByRole('region', { name: 'transactions.dashboard.filters.title' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ }));

    expect(screen.getByRole('region', { name: 'transactions.dashboard.filters.title' })).toBeInTheDocument();
  });

  it('closes the filters panel when the filter button is pressed again', () => {
    render(<MonthDashboardPage />);

    const button = screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(screen.queryByRole('region', { name: 'transactions.dashboard.filters.title' })).not.toBeInTheDocument();
  });

  it('reports the chosen direction through the filter setter', () => {
    dashboardFiltersState = { ...dashboardFiltersState, filters: {} };

    render(<MonthDashboardPage />);
    fireEvent.click(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ }));
    fireEvent.click(screen.getByRole('button', { name: 'transactions.direction.in' }));

    expect(setFilter).toHaveBeenCalledWith('direction', 'IN');
  });

  it('shows the active filter counter next to the filter button', () => {
    dashboardFiltersState = { ...dashboardFiltersState, filters: { category_id: 'category-1' }, hasActiveFilters: true };

    render(<MonthDashboardPage />);

    expect(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ })).toHaveTextContent('1');
  });

  it('hides the counter when no filter is chosen', () => {
    render(<MonthDashboardPage />);

    expect(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ })).not.toHaveTextContent('1');
  });

  it('offers the account and category groups with the options it receives', () => {
    dashboardFiltersState = {
      ...dashboardFiltersState,
      accounts: [{ label: 'Conta corrente', value: 'account-1' }],
      categories: [{ label: 'Alimentação', value: 'category-1' }],
    };

    render(<MonthDashboardPage />);
    fireEvent.click(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ }));

    expect(screen.getByText('Conta corrente')).toBeInTheDocument();
    expect(screen.getByText('Alimentação')).toBeInTheDocument();
  });

  it('clears every filter when the clear button is pressed', () => {
    dashboardFiltersState = {
      ...dashboardFiltersState,
      filters: { account_id: 'account-1' },
      hasActiveFilters: true,
      accounts: [{ label: 'Conta corrente', value: 'account-1' }],
    };

    render(<MonthDashboardPage />);
    fireEvent.click(screen.getByRole('button', { name: /transactions\.dashboard\.filters\.button/ }));
    fireEvent.click(screen.getByText('transactions.dashboard.filters.clear'));

    expect(clearFilters).toHaveBeenCalledTimes(1);
  });

  it('filters the charts by the chosen category without another request', () => {
    statementState = {
      ...statementState,
      entries: [
        entry({ id: 'food', name: 'Mercado', value: 100, categoryName: 'Alimentação' }),
        entry({ id: 'transport', name: 'Ônibus', value: 50, categoryName: 'Transporte' }),
      ],
    };
    dashboardFiltersState = {
      ...dashboardFiltersState,
      filters: { category_id: 'category-food' },
      hasActiveFilters: true,
    };

    render(<MonthDashboardPage />);

    // O mock de `Statement` não carrega `category_id`, então nenhuma entrada
    // passa: o gráfico de saídas fica vazio, provando que o filtro foi aplicado
    // sobre as entradas e não sobre o resultado já calculado.
    const donuts = screen.getAllByTestId('donut');
    expect(donuts.map((donut) => donut.getAttribute('data-count'))).toEqual(['0', '0', '0']);
  });
});
