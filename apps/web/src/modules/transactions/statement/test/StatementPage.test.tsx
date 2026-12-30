import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { Result } from '@fintech/shared';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { TransactionSeries } from '../../transaction-series/schemas';
import { transactionBffService } from '../../transaction/services/bff';
import { StatementSourceMap } from '../enum';
import StatementPage from '../pages/StatementPage';
import { Statement } from '../schemas';
import useStatement from '../hooks/use-statement';
import useStatementPreferences from '../hooks/use-statement-preferences';
import useToggleStatementEntrySettled from '../hooks/use-toggle-statement-entry-settled';
import useTransactionOptions from '../../transaction/hooks/use-transaction-options';
import useTransactionSeries from '../../transaction-series/hooks/use-transaction-series';

import type { ReactNode } from 'react';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();
const refresh = jest.fn();
const toggleSettled = jest.fn();
const setView = jest.fn();
const setGrouping = jest.fn();
const toggleFilters = jest.fn();
const setFilter = jest.fn();
const shiftPeriod = jest.fn();
const setPeriod = jest.fn();
const clearFilters = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal }),
    useUI: () => ({ locale: 'pt-BR' }),
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
    Form: jest.fn((props: { children?: ReactNode }) => props.children ?? null),
  };
});

jest.mock('../hooks/use-statement', () => {
  const actual = jest.requireActual('../hooks/use-statement');

  return {
    __esModule: true,
    default: jest.fn(),
    groupStatementEntries: actual.groupStatementEntries,
    formatClassification: actual.formatClassification,
    formatDateOnly: actual.formatDateOnly,
    formatDayLabel: actual.formatDayLabel,
  };
});
jest.mock('../hooks/use-statement-preferences', () => ({
  __esModule: true,
  default: jest.fn(),
  STATEMENT_GROUPINGS: ['date', 'account', 'category', 'subcategory'],
  STATEMENT_GROUPING_LABELS: {
    date: 'transactions.statement.grouping.date',
    account: 'transactions.statement.grouping.account',
    category: 'transactions.statement.grouping.category',
    subcategory: 'transactions.statement.grouping.subcategory',
  },
}));
jest.mock('../hooks/use-toggle-statement-entry-settled', () => {
  const actual = jest.requireActual('../hooks/use-toggle-statement-entry-settled');

  return {
    __esModule: true,
    default: jest.fn(),
    resolveScheduledStoredId: actual.resolveScheduledStoredId,
  };
});
jest.mock('../../transaction/hooks/use-transaction-options', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('../../transaction-series/hooks/use-transaction-series', () => ({
  __esModule: true,
  default: jest.fn(),
}));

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

function occurrence(): Statement {
  return entry({
    id: 'series-1:1',
    name: 'Aluguel',
    source: StatementSourceMap.SCHEDULED,
    occurrence_index: 1,
    occurrence_on: expectedOn,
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
}

type StatementPreferencesShape = {
  version: 1;
  view: 'table' | 'cards';
  grouping: 'date' | 'account' | 'category' | 'subcategory';
  filtersOpen: boolean;
  filters: {
    start_date: string;
    end_date: string;
    status?: (typeof TransactionStatusMap)[keyof typeof TransactionStatusMap];
  };
};

const preferences: StatementPreferencesShape = {
  version: 1,
  view: 'table',
  grouping: 'account',
  filtersOpen: false,
  filters: { start_date: '2026-11-01', end_date: '2026-11-30' },
};

const statementHook = {
  entries: [] as Statement[],
  total: 0,
  isLoading: false,
  error: null as string | null,
  refresh,
};

function series() {
  return TransactionSeries.tryCreate({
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
  });
}

type SeriesHookShape = {
  series: ReturnType<typeof series> | null;
  isLoading: boolean;
  error: string | null;
  fetchById: jest.Mock;
};

const seriesHook: SeriesHookShape = {
  series: series(),
  isLoading: false,
  error: null,
  fetchById: jest.fn().mockResolvedValue(series()),
};

function mockHooks(
  overrides: { preferences?: Partial<StatementPreferencesShape>; series?: Partial<SeriesHookShape> } = {},
) {
  jest.mocked(useStatementPreferences).mockReturnValue({
    preferences: { ...preferences, ...overrides.preferences },
    monthLabel: 'novembro de 2026',
    period: { year: 2026, month: 11 },
    setView,
    setGrouping,
    toggleFilters,
    setFilter,
    shiftPeriod,
    setPeriod,
    clearFilters,
  } as never);
  jest.mocked(useStatement).mockReturnValue(statementHook as never);
  jest.mocked(useToggleStatementEntrySettled).mockReturnValue({ toggleSettled, togglingId: null } as never);
  jest.mocked(useTransactionOptions).mockReturnValue({
    accounts: [{ label: 'Conta', value: 'account-1' }],
    creditCards: [{ label: 'Cartão', value: 'card-1' }],
    subcategories: [],
    isLoading: false,
    error: null,
  } as never);
  jest.mocked(useTransactionSeries).mockReturnValue({
    ...seriesHook,
    ...overrides.series,
    persist: jest.fn(),
    remove: jest.fn(),
  } as never);
}

describe('StatementPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    statementHook.entries = [];
    statementHook.total = 0;
    statementHook.isLoading = false;
    statementHook.error = null;
    mockHooks();
  });

  it('renders the month and the empty state', () => {
    render(<StatementPage />);

    expect(screen.getByText('novembro de 2026')).toBeTruthy();
    expect(screen.getByText(/transactions\.statement\.empty\.title/)).toBeTruthy();
    expect(screen.getByText('transactions.statement.new_transaction')).toBeTruthy();
  });

  it('shows the loading text', () => {
    statementHook.isLoading = true;
    render(<StatementPage />);

    expect(screen.getByText('transactions.statement.loading')).toBeTruthy();
  });

  it('shows the error of the statement', () => {
    statementHook.error = 'transactions.statement.error.load';
    render(<StatementPage />);

    expect(screen.getByText('transactions.statement.error.load')).toBeTruthy();
  });

  it('renders the table with the entries', () => {
    statementHook.entries = [entry()];
    statementHook.total = 1;
    render(<StatementPage />);

    expect(screen.getByText('Mercado')).toBeTruthy();
  });

  it('renders the cards when the stored view is cards', () => {
    statementHook.entries = [entry()];
    mockHooks({ preferences: { view: 'cards' } });
    render(<StatementPage />);

    expect(screen.getByText('Mercado')).toBeTruthy();
  });

  it('opens the filters panel when it is stored as open', () => {
    mockHooks({ preferences: { filtersOpen: true } });
    render(<StatementPage />);

    expect(screen.getByText('transactions.statement.filters.all_accounts')).toBeTruthy();
  });

  it('moves the period through the toolbar', () => {
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText('transactions.statement.toolbar.previous_month'));
    fireEvent.click(screen.getByLabelText('transactions.statement.toolbar.next_month'));

    expect(shiftPeriod).toHaveBeenCalledWith(-1);
    expect(shiftPeriod).toHaveBeenCalledWith(1);
  });

  it('jumps straight to the chosen month through the toolbar selects', () => {
    render(<StatementPage />);

    fireEvent.click(screen.getByRole('combobox', { name: 'transactions.period.month_label' }));
    // A lista seleciona no `mousedown` (o `blur` do gatilho fecharia antes do `click`).
    fireEvent.mouseDown(screen.getByRole('option', { name: 'transactions.series.month.3' }));

    expect(setPeriod).toHaveBeenCalledWith({ year: 2026, month: 3 });
  });

  it('opens the create form and goes back through the cancel action', () => {
    render(<StatementPage />);

    fireEvent.click(screen.getByText('transactions.statement.new_transaction'));
    expect(screen.getByText('transactions.statement.new_transaction')).toBeTruthy();

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const formProps = Form.mock.calls.at(-1)?.[0] as { actions: { cancel: { onClick: () => void } } };
    act(() => formProps.actions.cancel.onClick());

    expect(screen.getByText(/transactions\.statement\.empty\.title/)).toBeTruthy();
  });

  it('opens the edit form of an entry', () => {
    statementHook.entries = [entry()];
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Mercado'));

    expect(screen.getByText('transactions.form.edit_title')).toBeTruthy();
  });

  it('opens the occurrence view for a series occurrence', () => {
    statementHook.entries = [occurrence()];
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Aluguel'));

    expect(screen.getByText('transactions.scheduled.title')).toBeTruthy();
  });

  it('deletes a transaction from the edit form', async () => {
    statementHook.entries = [entry()];
    jest.spyOn(transactionBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Mercado'));
    fireEvent.click(screen.getByText('form.action.delete'));

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await act(() => config.children.props.onSubmit('statement-1'));

    expect(transactionBffService.delete).toHaveBeenCalledWith('statement-1');
    expect(showAlert).toHaveBeenCalledWith({ variant: 'success', message: 'transactions.delete.success' });
    expect(refresh).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('alerts when the delete fails', async () => {
    statementHook.entries = [entry()];
    jest.spyOn(transactionBffService, 'delete').mockResolvedValue(Result.fail('boom'));
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Mercado'));
    fireEvent.click(screen.getByText('form.action.delete'));

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await act(() => config.children.props.onSubmit('statement-1'));

    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
    expect(refresh).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('applies the settled entry on screen without reloading', async () => {
    statementHook.entries = [entry()];
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.SETTLED }));
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));

    await waitFor(() => expect(toggleSettled).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
  });

  it('reloads when a situation filter is active', async () => {
    statementHook.entries = [entry()];
    mockHooks({ preferences: { filters: { ...preferences.filters, status: TransactionStatusMap.PENDING } } });
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.SETTLED }));
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('does nothing when the toggle fails', async () => {
    statementHook.entries = [entry()];
    toggleSettled.mockResolvedValue(undefined);
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));

    await waitFor(() => expect(toggleSettled).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
  });

  it('clears the filters from the empty state', () => {
    mockHooks({ preferences: { filters: { ...preferences.filters, status: TransactionStatusMap.PENDING } } });
    render(<StatementPage />);

    fireEvent.click(screen.getByText('transactions.statement.clear_filters'));

    expect(clearFilters).toHaveBeenCalled();
  });

  it('forwards the search and the view change', () => {
    statementHook.entries = [entry()];
    render(<StatementPage />);

    fireEvent.change(screen.getByLabelText('transactions.statement.toolbar.search.label'), {
      target: { value: 'Mercado' },
    });
    fireEvent.click(screen.getByRole('switch'));

    expect(setView).toHaveBeenCalledWith('cards');
  });

  it('forwards the grouping change', () => {
    statementHook.entries = [entry()];
    render(<StatementPage />);

    fireEvent.click(screen.getByText('transactions.statement.grouping.date'));

    expect(setGrouping).toHaveBeenCalledWith('date');
  });

  it('toggles the filters panel', () => {
    render(<StatementPage />);

    fireEvent.click(screen.getByText('transactions.statement.toolbar.filters'));

    expect(toggleFilters).toHaveBeenCalled();
  });

  it('applies the settled entry on screen and keeps the other entries as they are', async () => {
    statementHook.entries = [entry(), entry({ id: 'statement-2', name: 'Padaria' })];
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.SETTLED }));
    render(<StatementPage />);

    fireEvent.click(screen.getAllByLabelText(/transactions\.statement\.settle\.mark_settled/)[0] as HTMLElement);

    await waitFor(() =>
      expect(screen.getAllByLabelText(/transactions\.statement\.settle\.mark_pending/)).toHaveLength(1),
    );
    expect(screen.getAllByLabelText(/transactions\.statement\.settle\.mark_settled/)).toHaveLength(1);
  });

  it('drops the overlay of a previous response when the statement is replaced', async () => {
    statementHook.entries = [entry()];
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.SETTLED }));
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));
    await waitFor(() =>
      expect(screen.getByLabelText(/transactions\.statement\.settle\.mark_pending/)).toBeTruthy(),
    );

    // A new response arrives: the overlay of the old one no longer applies to it.
    statementHook.entries = [entry(), entry({ id: 'statement-2', name: 'Padaria' })];
    fireEvent.change(screen.getByLabelText('transactions.statement.toolbar.search.label'), {
      target: { value: 'Mercado' },
    });

    toggleSettled.mockResolvedValue(entry({ id: 'statement-2', name: 'Padaria', status: TransactionStatusMap.SETTLED }));
    fireEvent.click(screen.getAllByLabelText(/transactions\.statement\.settle\.mark_settled/)[0] as HTMLElement);

    await waitFor(() =>
      expect(screen.getAllByLabelText(/transactions\.statement\.settle\.mark_pending/)).toHaveLength(1),
    );
  });

  it('merges a second settled entry into the overlay of the same response', async () => {
    statementHook.entries = [entry()];
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.SETTLED }));
    render(<StatementPage />);

    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/));
    await waitFor(() =>
      expect(screen.getByLabelText(/transactions\.statement\.settle\.mark_pending/)).toBeTruthy(),
    );

    // Back to pending: the overlay of the same response is merged, not replaced.
    toggleSettled.mockResolvedValue(entry({ status: TransactionStatusMap.PENDING }));
    fireEvent.click(screen.getByLabelText(/transactions\.statement\.settle\.mark_pending/));

    await waitFor(() =>
      expect(screen.getByLabelText(/transactions\.statement\.settle\.mark_settled/)).toBeTruthy(),
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it('opens the create series screen from the toolbar dropdown', () => {
    render(<StatementPage />);

    fireEvent.click(screen.getByText('transactions.statement.toolbar.new_transaction'));
    fireEvent.click(screen.getByText('transactions.statement.toolbar.create_series'));

    expect(screen.getByText('transactions.series.new_title')).toBeTruthy();
  });

  it('goes from the occurrence to the series edit and back through cancel', () => {
    statementHook.entries = [occurrence()];
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Aluguel'));
    fireEvent.click(screen.getByText('transactions.scheduled.edit_series'));

    expect(screen.getByText('transactions.series.edit_title')).toBeTruthy();

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const formProps = Form.mock.calls.at(-1)?.[0] as { actions: { cancel: { onClick: () => void } } };
    act(() => formProps.actions.cancel.onClick());

    expect(screen.getByText('transactions.scheduled.title')).toBeTruthy();
  });

  it('reports a series that could not be loaded and goes back to the list', async () => {
    statementHook.entries = [occurrence()];
    mockHooks({ series: { series: null, fetchById: jest.fn().mockResolvedValue(undefined) } });
    render(<StatementPage />);

    fireEvent.click(screen.getByText('Aluguel'));
    fireEvent.click(screen.getByText('transactions.scheduled.edit_series'));

    await waitFor(() =>
      expect(showAlert).toHaveBeenCalledWith({
        variant: 'error',
        message: 'transactions.series.not_found',
      }),
    );
    expect(screen.getByText('transactions.statement.toolbar.filters')).toBeTruthy();
  });
});