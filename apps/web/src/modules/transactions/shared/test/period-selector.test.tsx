import { fireEvent, render, screen } from '@testing-library/react';

import PeriodSelector, { periodWithMonth, periodWithYear } from '../period-selector/PeriodSelector';

import type { ReactNode } from 'react';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');

  return {
    ...actual,
    useTranslationResolver: () => ({ resolve: (key: string) => key }),
    // Um `Select` de verdade traria a lista inteira para cada asserção; aqui o
    // que importa é o contrato do `PeriodSelector`: quais opções ele entrega e
    // o que faz com o valor escolhido.
    Select: ({
      name,
      label,
      value,
      options,
      disabled,
      searchable,
      searchPlaceholder,
      onValueChange,
    }: {
      name: string;
      label?: string;
      value?: string;
      options: ReadonlyArray<{ value: string; label: string }>;
      disabled?: boolean;
      searchable?: boolean;
      searchPlaceholder?: string;
      onValueChange?: (value: string, name: string) => void;
      children?: ReactNode;
    }) => (
      <div data-testid={`select-${name}`} data-disabled={disabled ? 'true' : 'false'}>
        <span data-testid={`label-${name}`}>{label}</span>
        <span data-testid={`value-${name}`}>{value}</span>
        <span data-testid={`searchable-${name}`}>{String(Boolean(searchable))}</span>
        <span data-testid={`search-placeholder-${name}`}>{searchPlaceholder}</span>
        <span data-testid={`options-${name}`}>
          {options.map((option) => option.value).join(',')}
        </span>
        <span data-testid={`labels-${name}`}>
          {options.map((option) => option.label).join(',')}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onValueChange?.('3', name)}
        >
          pick-3
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onValueChange?.('not-a-number', name)}
        >
          pick-invalid
        </button>
      </div>
    ),
  };
});

const onChange = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
});

describe('periodWithMonth', () => {
  it('keeps the year and swaps the month', () => {
    expect(periodWithMonth({ year: 2026, month: 11 }, '3')).toEqual({ year: 2026, month: 3 });
  });

  it('returns null when there is no period to change', () => {
    expect(periodWithMonth(null, '3')).toBeNull();
  });

  it('returns null when the value is not an integer', () => {
    expect(periodWithMonth({ year: 2026, month: 11 }, 'not-a-number')).toBeNull();
  });
});

describe('periodWithYear', () => {
  it('keeps the month and swaps the year', () => {
    expect(periodWithYear({ year: 2026, month: 11 }, '2024')).toEqual({ year: 2024, month: 11 });
  });

  it('returns null when there is no period to change', () => {
    expect(periodWithYear(null, '2024')).toBeNull();
  });

  it('returns null when the value is not an integer', () => {
    expect(periodWithYear({ year: 2026, month: 11 }, 'not-a-number')).toBeNull();
  });
});

describe('<PeriodSelector />', () => {
  it('renders the month and the year selects with the current period', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    expect(screen.getByTestId('label-period_month')).toHaveTextContent('transactions.period.month_label');
    expect(screen.getByTestId('label-period_year')).toHaveTextContent('transactions.period.year_label');
    expect(screen.getByTestId('value-period_month')).toHaveTextContent('11');
    expect(screen.getByTestId('value-period_year')).toHaveTextContent('2026');
  });

  it('offers every month translated by the series month keys', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    expect(screen.getByTestId('options-period_month')).toHaveTextContent(
      '1,2,3,4,5,6,7,8,9,10,11,12',
    );
    expect(screen.getByTestId('labels-period_month')).toHaveTextContent(
      'transactions.series.month.1,transactions.series.month.2',
    );
  });

  it('makes both selects searchable with their own search placeholder', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    expect(screen.getByTestId('searchable-period_month')).toHaveTextContent('true');
    expect(screen.getByTestId('searchable-period_year')).toHaveTextContent('true');
    expect(screen.getByTestId('search-placeholder-period_month')).toHaveTextContent(
      'transactions.period.month_search',
    );
    expect(screen.getByTestId('search-placeholder-period_year')).toHaveTextContent(
      'transactions.period.year_search',
    );
  });

  it('builds the year window around the current year, newest first', () => {
    const currentYear = new Date().getFullYear();

    render(<PeriodSelector period={{ year: currentYear, month: 11 }} onChange={onChange} />);

    const years = (screen.getByTestId('options-period_year').textContent ?? '').split(',').map(Number);

    expect(years).toHaveLength(16);
    expect(years[0]).toBe(currentYear + 5);
    expect(years.at(-1)).toBe(currentYear - 10);
    // Decrescente: o ano procurado quase sempre está perto do atual.
    expect([...years].sort((left, right) => right - left)).toEqual(years);
  });

  it('includes the selected year even when it falls outside the window', () => {
    render(<PeriodSelector period={{ year: 1999, month: 11 }} onChange={onChange} />);

    const years = (screen.getByTestId('options-period_year').textContent ?? '').split(',');

    expect(years).toContain('1999');
  });

  it('reports the chosen month keeping the year', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    fireEvent.click(screen.getAllByText('pick-3')[0] as HTMLElement);

    expect(onChange).toHaveBeenCalledWith({ year: 2026, month: 3 });
  });

  it('reports the chosen year keeping the month', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    // Os dois selects têm um botão "pick-3"; o do ano é o segundo.
    fireEvent.click(screen.getAllByText('pick-3')[1] as HTMLElement);

    expect(onChange).toHaveBeenCalledWith({ year: 3, month: 11 });
  });

  it('does not report anything when the value is not a number', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    // Vale para os dois selects: mês (primeiro) e ano (segundo).
    fireEvent.click(screen.getAllByText('pick-invalid')[0] as HTMLElement);
    fireEvent.click(screen.getAllByText('pick-invalid')[1] as HTMLElement);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('disables both selects and skips the change when there is no period', () => {
    render(<PeriodSelector period={null} onChange={onChange} />);

    expect(screen.getByTestId('select-period_month')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByTestId('select-period_year')).toHaveAttribute('data-disabled', 'true');

    // Mesmo que um evento chegue, nada é reportado: o período não existe.
    fireEvent.click(screen.getAllByText('pick-3')[0] as HTMLElement);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('appends the layout class it receives', () => {
    const { container } = render(
      <PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} className="extra" />,
    );

    expect(container.firstElementChild).toHaveClass('extra');
  });

  it('shows the month select by default, so the statement keeps its two selects', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} />);

    expect(screen.getByTestId('select-period_month')).toBeInTheDocument();
  });

  it('shows only the year select in the yearly mode', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} mode="year" />);

    expect(screen.queryByTestId('select-period_month')).not.toBeInTheDocument();
    expect(screen.getByTestId('select-period_year')).toHaveTextContent('2026');
  });

  it('keeps the month in the period it reports in the yearly mode', () => {
    render(<PeriodSelector period={{ year: 2026, month: 11 }} onChange={onChange} mode="year" />);

    fireEvent.click(screen.getByText('pick-3'));

    expect(onChange).toHaveBeenCalledWith({ year: 3, month: 11 });
  });
});
