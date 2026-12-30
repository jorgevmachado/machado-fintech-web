import { fireEvent, render, screen } from '@testing-library/react';

import DashboardFiltersPanel from '../components/filters-panel/DashboardFiltersPanel';

import type { ReactNode } from 'react';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');

  return {
    ...actual,
    useTranslationResolver: () => ({ resolve: (key: string) => key }),
    Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
      <button type="button" onClick={onClick}>
        {children}
      </button>
    ),
  };
});

const onFilterChange = jest.fn();
const onClearFilters = jest.fn();

const accounts = [
  { label: 'Conta corrente', value: 'account-1' },
  { label: 'Poupança', value: 'account-2' },
];

const categories = [
  { label: 'Alimentação', value: 'category-1' },
  { label: 'Transporte', value: 'category-2' },
];

beforeEach(() => {
  jest.clearAllMocks();
});

function renderPanel(overrides: Partial<Parameters<typeof DashboardFiltersPanel>[0]> = {}) {
  return render(
    <DashboardFiltersPanel
      filters={{}}
      accounts={accounts}
      categories={categories}
      hasActiveFilters={false}
      onFilterChange={onFilterChange}
      onClearFilters={onClearFilters}
      {...overrides}
    />,
  );
}

describe('<DashboardFiltersPanel />', () => {
  it('names the section so it can be found by role', () => {
    renderPanel();

    expect(screen.getByRole('region', { name: 'transactions.dashboard.filters.title' })).toBeInTheDocument();
  });

  it('offers a neutral pill and both directions', () => {
    renderPanel();

    expect(screen.getByRole('button', { name: 'transactions.dashboard.filters.all' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'transactions.direction.in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'transactions.direction.out' })).toBeInTheDocument();
  });

  it('reports the chosen direction', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'transactions.direction.in' }));

    expect(onFilterChange).toHaveBeenCalledWith('direction', 'IN');
  });

  it('clears the direction when the active pill is pressed again', () => {
    renderPanel({ filters: { direction: 'IN' } });

    const active = screen.getByRole('button', { name: 'transactions.direction.in' });
    expect(active).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(active);

    expect(onFilterChange).toHaveBeenCalledWith('direction', undefined);
  });

  it('clears the direction through the neutral pill', () => {
    renderPanel({ filters: { direction: 'OUT' } });

    fireEvent.click(screen.getByRole('button', { name: 'transactions.dashboard.filters.all' }));

    expect(onFilterChange).toHaveBeenCalledWith('direction', undefined);
  });

  it('offers every account and reports the chosen one', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Poupança' }));

    expect(onFilterChange).toHaveBeenCalledWith('account_id', 'account-2');
  });

  it('clears the account when the active one is pressed again', () => {
    renderPanel({ filters: { account_id: 'account-1' } });

    fireEvent.click(screen.getByRole('button', { name: 'Conta corrente' }));

    expect(onFilterChange).toHaveBeenCalledWith('account_id', undefined);
  });

  it('clears the account through the neutral pill', () => {
    renderPanel({ filters: { account_id: 'account-1' } });

    fireEvent.click(screen.getByRole('button', { name: 'transactions.dashboard.filters.all_accounts' }));

    expect(onFilterChange).toHaveBeenCalledWith('account_id', undefined);
  });

  it('offers every category and reports the chosen one', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Transporte' }));

    expect(onFilterChange).toHaveBeenCalledWith('category_id', 'category-2');
  });

  it('clears the category when the active one is pressed again', () => {
    renderPanel({ filters: { category_id: 'category-1' } });

    fireEvent.click(screen.getByRole('button', { name: 'Alimentação' }));

    expect(onFilterChange).toHaveBeenCalledWith('category_id', undefined);
  });

  it('clears the category through the neutral pill', () => {
    renderPanel({ filters: { category_id: 'category-1' } });

    fireEvent.click(screen.getByRole('button', { name: 'transactions.dashboard.filters.all_categories' }));

    expect(onFilterChange).toHaveBeenCalledWith('category_id', undefined);
  });

  it('hides the account group when there is no account to offer', () => {
    renderPanel({ accounts: [] });

    expect(screen.queryByRole('button', { name: 'transactions.dashboard.filters.all_accounts' })).not.toBeInTheDocument();
  });

  it('hides the category group when there is no category to offer', () => {
    renderPanel({ categories: [] });

    expect(screen.queryByRole('button', { name: 'transactions.dashboard.filters.all_categories' })).not.toBeInTheDocument();
  });

  it('hides the clear button while no filter is chosen', () => {
    renderPanel();

    expect(screen.queryByRole('button', { name: 'transactions.dashboard.filters.clear' })).not.toBeInTheDocument();
  });

  it('shows the clear button and clears every filter', () => {
    renderPanel({ filters: { category_id: 'category-1' }, hasActiveFilters: true });

    fireEvent.click(screen.getByRole('button', { name: 'transactions.dashboard.filters.clear' }));

    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });
});
