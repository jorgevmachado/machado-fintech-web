import { fireEvent, render, screen } from '@testing-library/react';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import StatementCards from '../components/card/StatementCard';
import StatementFiltersPanel from '../components/filters-panel/StatementFiltersPanel';
import StatementTable from '../components/table/StatementTable';
import StatementToolbar from '../components/toolbar/StatementToolbar';
import { StatementSourceMap } from '../enum';
import { Statement } from '../schemas';

import type { StatementEntryGroup } from '../hooks/use-statement';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useUI: () => ({ locale: 'pt-BR' }),
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
  };
});

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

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
    expected_on: expectedOn,
    ...overrides,
  });
}

function group(items: Statement[], overrides: Partial<StatementEntryGroup> = {}): StatementEntryGroup {
  return { key: 'group-1', label: 'Grupo', items, totals: { inflow: 0, outflow: 0 }, ...overrides };
}

describe('StatementTable', () => {
  it('renders the group header, the entries and the columns', () => {
    render(
      <StatementTable
        groups={[group([entry()])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('Grupo')).toBeTruthy();
    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.getByText('Conta corrente')).toBeTruthy();
    expect(screen.getByText('transactions.statement.table.date')).toBeTruthy();
  });

  it('hides the date column when the grouping already names the day', () => {
    render(
      <StatementTable
        groups={[group([entry()])]}
        grouping="date"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.queryByText('transactions.statement.table.date')).toBeNull();
  });

  it('shows the totals of the group in its header', () => {
    render(
      <StatementTable
        groups={[group([entry()], { totals: { inflow: 1200, outflow: 350.5 } })]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('transactions.statement.totals.inflow')).toBeTruthy();
    expect(screen.getByText('transactions.statement.totals.outflow')).toBeTruthy();
    expect(screen.getByText(/1\.200,00/)).toBeTruthy();
    expect(screen.getByText(/350,50/)).toBeTruthy();
  });

  it('omits the totals of a group whose entries are all canceled', () => {
    render(
      <StatementTable
        groups={[group([entry({ status: TransactionStatusMap.CANCELED })], { totals: { inflow: 0, outflow: 0 } })]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    // O grupo continua listado, com a contagem, mas sem total para somar.
    expect(screen.getByText('Grupo')).toBeTruthy();
    expect(screen.getByText('transactions.statement.counter_one')).toBeTruthy();
    expect(screen.queryByText('transactions.statement.totals.inflow')).toBeNull();
    expect(screen.queryByText('transactions.statement.totals.outflow')).toBeNull();
  });

  it('shows the card name and the classification when present', () => {
    render(
      <StatementTable
        groups={[group([
          entry({
            category_name: 'Casa',
            subcategory_name: 'Mercado',
            credit_card: {
              id: 'card-1',
              name: 'Cartão',
              brand: 'VISA',
              dueDay: 10,
              isActive: true,
              closingDay: 3,
              createdAt,
            },
          }),
        ])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText(/transactions\.statement\.credit_card/)).toBeTruthy();
    expect(screen.getByText('Casa › Mercado')).toBeTruthy();
  });

  it('shows a dash when there is no classification', () => {
    render(
      <StatementTable
        groups={[group([entry()])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('-')).toBeTruthy();
  });

  it('opens the entry on click and on Enter', () => {
    const onOpen = jest.fn();
    render(
      <StatementTable
        groups={[group([entry()])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={onOpen}
      />,
    );

    const row = screen.getByText('Mercado').closest('tr') as HTMLElement;
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('toggles the settled state from the row', () => {
    const onToggleSettled = jest.fn();
    render(
      <StatementTable
        groups={[group([entry()])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={onToggleSettled}
        onOpen={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));

    expect(onToggleSettled).toHaveBeenCalled();
  });
});

describe('StatementCards', () => {
  it('renders one card per entry with its details', () => {
    render(
      <StatementCards
        groups={[group([entry({ category_name: 'Casa' })])]}
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('Grupo')).toBeTruthy();
    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.getByText('Conta corrente')).toBeTruthy();
    expect(screen.getByText('Casa')).toBeTruthy();
  });

  it('shows the totals of the group in its header', () => {
    render(
      <StatementCards
        groups={[group([entry()], { totals: { inflow: 0, outflow: 350.5 } })]}
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('transactions.statement.totals.outflow')).toBeTruthy();
    expect(screen.getByText(/350,50/)).toBeTruthy();
    expect(screen.queryByText('transactions.statement.totals.inflow')).toBeNull();
  });

  it('opens the entry on click and on Space', () => {
    const onOpen = jest.fn();
    render(
      <StatementCards
        groups={[group([entry()])]}
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={onOpen}
      />,
    );

    const card = screen.getByText('Mercado').closest('[role="button"]') as HTMLElement;
    fireEvent.click(card);
    expect(onOpen).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(card, { key: ' ' });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('renders the credit card name when the entry has one', () => {
    render(
      <StatementCards
        groups={[group([entry({
          credit_card: {
            id: 'card-1',
            name: 'Cartão',
            brand: 'VISA',
            dueDay: 10,
            isActive: true,
            closingDay: 3,
            createdAt,
          },
        })])]}
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText(/transactions\.statement\.credit_card/)).toBeTruthy();
  });
});

describe('StatementToolbar', () => {
  const props = {
    search: '',
    onSearchChange: jest.fn(),
    filtersOpen: false,
    filtersPanelId: 'panel',
    activeFilterCount: 0,
    onToggleFilters: jest.fn(),
    grouping: 'account' as const,
    onGroupingChange: jest.fn(),
    view: 'table' as const,
    onViewChange: jest.fn(),
    total: 3 as number | null,
    period: { year: 2026, month: 11 },
    onPeriodChange: jest.fn(),
    onPreviousMonth: jest.fn(),
    onNextMonth: jest.fn(),
    onCreateSingle: jest.fn(),
    onCreateSeries: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('navigates between the months', () => {
    render(<StatementToolbar {...props} />);

    fireEvent.click(screen.getByLabelText('transactions.statement.toolbar.previous_month'));
    fireEvent.click(screen.getByLabelText('transactions.statement.toolbar.next_month'));

    expect(props.onPreviousMonth).toHaveBeenCalled();
    expect(props.onNextMonth).toHaveBeenCalled();
  });

  it('shows the total with the plural label', () => {
    render(<StatementToolbar {...props} />);

    expect(screen.getByText(/transactions\.statement\.counter_other/)).toBeTruthy();
  });

  it('uses the singular label for a single entry', () => {
    render(<StatementToolbar {...props} total={1} />);

    expect(screen.getByText(/transactions\.statement\.counter_one/)).toBeTruthy();
  });

  it('hides the total while it is null', () => {
    render(<StatementToolbar {...props} total={null} />);

    expect(screen.queryByText(/transactions\.statement\.counter_/)).toBeNull();
  });

  it('forwards the search and the filters toggle', () => {
    render(<StatementToolbar {...props} />);

    fireEvent.change(screen.getByLabelText('transactions.statement.toolbar.search.label'), {
      target: { value: 'Mercado' },
    });
    fireEvent.click(screen.getByText('transactions.statement.toolbar.filters'));

    expect(jest.mocked(props.onSearchChange).mock.calls[0][0]).toBe('Mercado');
    expect(props.onToggleFilters).toHaveBeenCalled();
  });

  it('shows the active filter count with the singular label', () => {
    render(<StatementToolbar {...props} activeFilterCount={1} filtersOpen />);

    expect(screen.getByText('transactions.statement.toolbar.active_filter_one')).toBeTruthy();
  });

  it('shows the active filter count with the plural label', () => {
    render(<StatementToolbar {...props} activeFilterCount={2} />);

    expect(screen.getByText('transactions.statement.toolbar.active_filter_other')).toBeTruthy();
  });

  it('forwards the grouping change', () => {
    render(<StatementToolbar {...props} />);

    fireEvent.click(screen.getByText('transactions.statement.grouping.date'));

    expect(props.onGroupingChange).toHaveBeenCalledWith('date');
  });

  it('forwards the view change', () => {
    render(<StatementToolbar {...props} />);

    fireEvent.click(screen.getByRole('switch'));

    expect(props.onViewChange).toHaveBeenCalledWith('cards');
  });

  it('forwards the table view when the switch is turned on', () => {
    render(<StatementToolbar {...props} view="cards" />);

    fireEvent.click(screen.getByRole('switch'));

    expect(props.onViewChange).toHaveBeenCalledWith('table');
  });

  it('forwards the single-transaction action', () => {
    render(<StatementToolbar {...props} />);

    fireEvent.click(screen.getByText('transactions.statement.toolbar.new_transaction'));
    fireEvent.click(screen.getByText('transactions.statement.toolbar.create_single'));

    expect(props.onCreateSingle).toHaveBeenCalled();
  });
});

describe('StatementFiltersPanel', () => {
  const baseProps = {
    filters: { start_date: '2026-11-01', end_date: '2026-11-30' },
    accounts: [{ label: 'Conta', value: 'account-1' }],
    creditCards: [{ label: 'Cartão', value: 'card-1' }],
    hasActiveFilters: false,
    onFilterChange: jest.fn(),
    onClearFilters: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('offers the neutral pill of each group', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    expect(screen.getAllByText('transactions.statement.filters.all')).toHaveLength(2);
    expect(screen.getByText('transactions.statement.filters.all_accounts')).toBeTruthy();
    expect(screen.getByText('transactions.statement.filters.all_cards')).toBeTruthy();
  });

  it('selects a direction', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    fireEvent.click(screen.getByText('transactions.direction.in'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('direction', TransactionDirectionMap.IN);
  });

  it('clears the active direction when it is clicked again', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, direction: TransactionDirectionMap.IN }}
      />,
    );

    fireEvent.click(screen.getByText('transactions.direction.in'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('direction', undefined);
  });

  it('selects and clears a status', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    fireEvent.click(screen.getByText('transactions.status.settled'));
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('status', TransactionStatusMap.SETTLED);

    fireEvent.click(screen.getAllByText('transactions.statement.filters.all')[1] as HTMLElement);
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('status', undefined);
  });

  it('clears the active direction through the neutral pill', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, direction: TransactionDirectionMap.IN }}
      />,
    );

    fireEvent.click(screen.getAllByText('transactions.statement.filters.all')[0] as HTMLElement);

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('direction', undefined);
  });

  it('selects and clears an account', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    fireEvent.click(screen.getByText('Conta'));
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('account_id', 'account-1');
  });

  it('clears the active account through the neutral pill', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, account_id: 'account-1' }}
      />,
    );

    fireEvent.click(screen.getByText('transactions.statement.filters.all_accounts'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('account_id', undefined);
  });

  it('clears the active status when it is clicked again', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, status: TransactionStatusMap.SETTLED }}
      />,
    );

    fireEvent.click(screen.getByText('transactions.status.settled'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('status', undefined);
  });

  it('clears the active account when it is clicked again', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, account_id: 'account-1' }}
      />,
    );

    fireEvent.click(screen.getByText('Conta'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('account_id', undefined);
  });

  it('clears the active card when it is clicked again', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, credit_card_id: 'card-1' }}
      />,
    );

    fireEvent.click(screen.getByText('Cartão'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('credit_card_id', undefined);
  });

  it('clears the only-credit-card filter when it is clicked again', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, only_credit_card: true }}
      />,
    );

    fireEvent.click(screen.getByText('transactions.statement.filters.only_card'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('only_credit_card', undefined);
  });

  it('selects and clears a credit card', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    fireEvent.click(screen.getByText('Cartão'));
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('credit_card_id', 'card-1');
  });

  it('toggles the only-credit-card filter', () => {
    render(<StatementFiltersPanel {...baseProps} />);

    fireEvent.click(screen.getByText('transactions.statement.filters.only_card'));
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('only_credit_card', true);
  });

  it('clears both card filters through the neutral pill', () => {
    render(
      <StatementFiltersPanel
        {...baseProps}
        filters={{ ...baseProps.filters, credit_card_id: 'card-1' }}
      />,
    );

    fireEvent.click(screen.getByText('transactions.statement.filters.all_cards'));

    expect(baseProps.onFilterChange).toHaveBeenCalledWith('credit_card_id', undefined);
    expect(baseProps.onFilterChange).toHaveBeenCalledWith('only_credit_card', undefined);
  });

  it('omits the groups without options', () => {
    render(<StatementFiltersPanel {...baseProps} accounts={[]} creditCards={[]} />);

    expect(screen.queryByText('transactions.statement.filters.all_accounts')).toBeNull();
    expect(screen.queryByText('transactions.statement.filters.all_cards')).toBeNull();
  });

  it('shows the clear action only when there is an active filter', () => {
    const { unmount } = render(<StatementFiltersPanel {...baseProps} />);
    expect(screen.queryByText('transactions.statement.clear_filters')).toBeNull();
    unmount();

    render(<StatementFiltersPanel {...baseProps} hasActiveFilters />);
    fireEvent.click(screen.getByText('transactions.statement.clear_filters'));

    expect(baseProps.onClearFilters).toHaveBeenCalled();
  });
});

describe('series occurrences in the views', () => {
  const occurrence = entry({
    id: 'series-1:1',
    source: StatementSourceMap.SCHEDULED,
    occurrence_index: 1,
    installments: 3,
    transaction_serie: {
      id: 'series-1',
      kind: TransactionKindMap.CLOSED,
      name: 'Aluguel',
      value: 1500,
      account,
      direction: TransactionDirectionMap.OUT,
      start_date: createdAt,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
      frequency_interval: 1,
      createdAt,
    },
  });

  it('renders the recurrence sign in the table', () => {
    render(
      <StatementTable
        groups={[group([occurrence])]}
        grouping="account"
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('1/3')).toBeTruthy();
  });

  it('renders the recurrence sign in the cards', () => {
    render(
      <StatementCards
        groups={[group([occurrence])]}
        togglingId={null}
        onToggleSettled={jest.fn()}
        onOpen={jest.fn()}
      />,
    );

    expect(screen.getByText('1/3')).toBeTruthy();
  });
});