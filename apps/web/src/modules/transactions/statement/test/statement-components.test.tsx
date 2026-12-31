import { fireEvent, render, screen } from '@testing-library/react';

import { Money } from '@fintech/shared';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import GroupCount from '../components/group-count/GroupCount';
import GroupTotals from '../components/group-totals/GroupTotals';
import RecurrenceSign from '../components/recurrence-sign/RecurrenceSign';
import SeriesOriginSection from '../components/series-origin-section/SeriesOriginSection';
import SettleToggleButton from '../components/settle-toggle-button/SettleToggleButton';
import { openOnActivationKey } from '../components/table/StatementTable';
import TransactionAmount, { formatCurrency } from '../components/transaction-amount/TransactionAmount';
import TransactionStatusBadge from '../components/transaction-status-badge/TransactionStatusBadge';
import { StatementSourceMap } from '../enum';
import { Statement } from '../schemas';

import type { KeyboardEvent } from 'react';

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

function series(overrides: Record<string, unknown> = {}) {
  return {
    id: 'series-1',
    kind: TransactionKindMap.CLOSED,
    name: 'Aluguel',
    value: 1500,
    account,
    direction: TransactionDirectionMap.OUT,
    start_date: createdAt,
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    installments: 12,
    createdAt,
    ...overrides,
  };
}

describe('GroupCount', () => {
  it('renders the count and its singular label', () => {
    render(<GroupCount count={1} />);

    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('transactions.statement.counter_one')).toBeTruthy();
  });

  it('uses the plural label from two entries on', () => {
    render(<GroupCount count={2} />);

    expect(screen.getByText('transactions.statement.counter_other')).toBeTruthy();
  });
});

describe('GroupTotals', () => {
  it('renders both sides with their labels and signs', () => {
    render(<GroupTotals totals={{ inflow: 1200, outflow: 350.5 }} />);

    expect(screen.getByText('transactions.statement.totals.inflow')).toBeTruthy();
    expect(screen.getByText('transactions.statement.totals.outflow')).toBeTruthy();
    expect(screen.getByText(/\+/)).toBeTruthy();
    expect(screen.getByText(/1\.200,00/)).toBeTruthy();
    expect(screen.getByText(/350,50/)).toBeTruthy();
  });

  it('hides the side that is zero, for the direction filter', () => {
    render(<GroupTotals totals={{ inflow: 1200, outflow: 0 }} />);

    expect(screen.getByText('transactions.statement.totals.inflow')).toBeTruthy();
    expect(screen.queryByText('transactions.statement.totals.outflow')).toBeNull();
  });

  it('renders nothing when the group has no countable entry', () => {
    const { container } = render(<GroupTotals totals={{ inflow: 0, outflow: 0 }} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders a negative total without duplicating the sign', () => {
    // `formatCurrency` já emite o sinal do número; o `-` do lado é o da saída.
    render(<GroupTotals totals={{ inflow: 0, outflow: -40 }} />);

    expect(screen.getByText(/350|40,00/)).toBeTruthy();
    expect(screen.queryByText(/-\s*-/)).toBeNull();
  });

  it('hides a total that is not a finite number', () => {
    const { container } = render(
      <GroupTotals totals={{ inflow: Number.NaN, outflow: Number.POSITIVE_INFINITY }} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('keeps a negative inflow on the inflow side, in module', () => {
    render(<GroupTotals totals={{ inflow: -100, outflow: 0 }} />);

    expect(screen.getByText('transactions.statement.totals.inflow')).toBeTruthy();
    expect(screen.queryByText('transactions.statement.totals.outflow')).toBeNull();
    expect(screen.queryByText(/-\s*-/)).toBeNull();
  });
});

describe('TransactionAmount', () => {
  it('formats the value with the locale of the UI', () => {
    expect(formatCurrency(1234.5, 'pt-BR')).toContain('1.234,50');
    expect(formatCurrency(1234.5, 'en-US')).toContain('1,234.50');
  });

  it('falls back to the raw value when the money cannot be created', () => {
    const spy = jest.spyOn(Money, 'tryCreate').mockReturnValue({ isFailure: true } as never);

    expect(formatCurrency(10, 'pt-BR')).toBe('10');
    spy.mockRestore();
  });

  it('shows an inflow with a plus sign', () => {
    render(<TransactionAmount entry={entry({ direction: TransactionDirectionMap.IN })} />);

    expect(screen.getByText(/^\+/)).toBeTruthy();
  });

  it('shows an outflow with a minus sign', () => {
    render(<TransactionAmount entry={entry()} />);

    expect(screen.getByText(/^-/)).toBeTruthy();
  });
});

describe('TransactionStatusBadge', () => {
  it.each([
    [TransactionStatusMap.PENDING, 'transactions.status.pending'],
    [TransactionStatusMap.SETTLED, 'transactions.status.settled'],
    [TransactionStatusMap.CANCELED, 'transactions.status.canceled'],
  ])('renders the label of %s', (status, label) => {
    render(<TransactionStatusBadge status={status} />);

    expect(screen.getByText(label)).toBeTruthy();
  });
});

describe('RecurrenceSign', () => {
  it('renders nothing for a standalone transaction', () => {
    const { container } = render(<RecurrenceSign entry={entry()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the installment of a closed series', () => {
    render(
      <RecurrenceSign
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 3,
          installments: 12,
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.getByText('3/12')).toBeTruthy();
  });

  it('omits the installment for an open series', () => {
    const { container } = render(
      <RecurrenceSign
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 3,
          transaction_serie: series({ kind: TransactionKindMap.OPEN }),
        })}
      />,
    );

    expect(container.querySelector('.tabular-nums')).toBeNull();
  });

  it('names the series in the screen-reader text', () => {
    render(
      <RecurrenceSign
        entry={entry({
          source: StatementSourceMap.PROJECTED,
          occurrence_index: 1,
          installments: 3,
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.getByText(/transactions\.statement\.series_of/)).toBeTruthy();
  });

  it('falls back to an empty name when the occurrence has no series attached', () => {
    render(
      <RecurrenceSign
        entry={entry({ source: StatementSourceMap.PROJECTED, occurrence_index: 1 })}
      />,
    );

    expect(screen.getByText(/transactions\.statement\.series_of/)).toBeTruthy();
  });
});

describe('SeriesOriginSection', () => {
  it('renders nothing without a series', () => {
    const { container } = render(<SeriesOriginSection entry={entry()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders the series name, kind and installment', () => {
    render(
      <SeriesOriginSection
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 3,
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.getByText('Aluguel')).toBeTruthy();
    expect(screen.getByText('transactions.series.kind.closed')).toBeTruthy();
    expect(screen.getByText(/transactions\.series\.origin\.installment/)).toBeTruthy();
  });

  it('falls back to zero when the occurrence has no index', () => {
    render(
      <SeriesOriginSection
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.getByText(/transactions\.series\.origin\.installment/)).toBeTruthy();
  });

  it('omits the installment for an open series', () => {
    render(
      <SeriesOriginSection
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 1,
          transaction_serie: series({ kind: TransactionKindMap.OPEN }),
        })}
      />,
    );

    expect(screen.queryByText(/transactions\.series\.origin\.installment/)).toBeNull();
  });

  it('shows the original date when the occurrence was moved', () => {
    render(
      <SeriesOriginSection
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 1,
          occurrence_on: new Date('2026-11-08T00:00:00.000Z'),
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.getByText('08/11/2026')).toBeTruthy();
  });

  it('hides the original date when it matches the expected one', () => {
    render(
      <SeriesOriginSection
        entry={entry({
          source: StatementSourceMap.SCHEDULED,
          occurrence_index: 1,
          occurrence_on: expectedOn,
          transaction_serie: series(),
        })}
      />,
    );

    expect(screen.queryByText('10/11/2026')).toBeNull();
  });
});

describe('SettleToggleButton', () => {
  it('marks a pending entry as settled', () => {
    const onToggle = jest.fn();
    render(<SettleToggleButton entry={entry()} isToggling={false} onToggle={onToggle} />);

    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);

    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ id: 'statement-1' }));
  });

  it('marks a settled entry as pending', () => {
    render(
      <SettleToggleButton
        entry={entry({ status: TransactionStatusMap.SETTLED })}
        isToggling={false}
        onToggle={jest.fn()}
      />,
    );

    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('is disabled while toggling', () => {
    render(<SettleToggleButton entry={entry()} isToggling onToggle={jest.fn()} />);

    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('is disabled for a canceled entry and still swallows the click', () => {
    const onToggle = jest.fn();
    const { container } = render(
      <SettleToggleButton
        entry={entry({ status: TransactionStatusMap.CANCELED })}
        isToggling={false}
        onToggle={onToggle}
      />,
    );

    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(container.firstElementChild as HTMLElement);

    expect(onToggle).not.toHaveBeenCalled();
  });

  it('stops the keyboard event from reaching the row', () => {
    const parentKeyDown = jest.fn();
    render(
      <div onKeyDown={parentKeyDown}>
        <SettleToggleButton entry={entry()} isToggling={false} onToggle={jest.fn()} />
      </div>,
    );

    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });

    expect(parentKeyDown).not.toHaveBeenCalled();
  });

  it('stops the keyboard event on the canceled wrapper too', () => {
    const parentKeyDown = jest.fn();
    const { container } = render(
      <div onKeyDown={parentKeyDown}>
        <SettleToggleButton
          entry={entry({ status: TransactionStatusMap.CANCELED })}
          isToggling={false}
          onToggle={jest.fn()}
        />
      </div>,
    );

    const wrapper = container.querySelector('span[tabindex="0"]') as HTMLElement;
    fireEvent.keyDown(wrapper, { key: 'Enter' });

    expect(parentKeyDown).not.toHaveBeenCalled();
  });
});

describe('openOnActivationKey', () => {
  function keyboardEvent(key: string, sameTarget = true) {
    return {
      key,
      target: {},
      currentTarget: sameTarget ? {} : { other: true },
      preventDefault: jest.fn(),
    } as unknown as KeyboardEvent<HTMLElement>;
  }

  it('opens on Enter', () => {
    const open = jest.fn();
    const event = keyboardEvent('Enter');
    (event as unknown as { target: object }).target = (event as unknown as { currentTarget: object }).currentTarget;

    openOnActivationKey(event, open);

    expect(open).toHaveBeenCalled();
  });

  it('opens on Space and prevents the scroll', () => {
    const open = jest.fn();
    const event = keyboardEvent(' ');
    (event as unknown as { target: object }).target = (event as unknown as { currentTarget: object }).currentTarget;

    openOnActivationKey(event, open);

    expect(open).toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('ignores the key that came from a child element', () => {
    const open = jest.fn();

    openOnActivationKey(keyboardEvent('Enter', false), open);

    expect(open).not.toHaveBeenCalled();
  });

  it('ignores other keys', () => {
    const open = jest.fn();
    const event = keyboardEvent('Tab');
    (event as unknown as { target: object }).target = (event as unknown as { currentTarget: object }).currentTarget;

    openOnActivationKey(event, open);

    expect(open).not.toHaveBeenCalled();
  });
});