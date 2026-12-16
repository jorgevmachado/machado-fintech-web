import { act, render, screen } from '@testing-library/react';

import { Money, Result } from '@fintech/shared';

import SeriesCreateForm from '../components/form/SeriesCreateForm';
import SeriesEditView from '../components/form/SeriesEditView';
import TransactionSeriesForm from '../components/form/TransactionSeriesForm';
import { TransactionDirectionMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../enum';
import useTransactionSeries from '../hooks/use-transaction-series';
import { TransactionSeries } from '../schemas';

import type { ReactNode } from 'react';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();
const persist = jest.fn();
const remove = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal }),
    useUI: () => ({ locale: 'pt-BR' }),
    useTranslationResolver: () => ({ resolve: (key: string) => key }),
    Form: jest.fn((props: { children?: ReactNode }) => props.children ?? null),
  };
});

jest.mock('../hooks/use-transaction-series', () => ({ __esModule: true, default: jest.fn() }));

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  onChange?: (event: { target: { name?: string; value?: string } }) => void;
  initialValues?: Record<string, string>;
  fields?: Array<{
    name?: string;
    type: string;
    options?: Array<{ value: string; label: string }>;
    placeholder?: string;
  }>;
  actions: { submit: { children: string }; cancel: { onClick: () => void } };
};

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const options = {
  accounts: [{ label: 'Conta', value: 'account-1' }],
  creditCards: [{ label: 'Cartão', value: 'card-1' }],
  subcategories: [{ label: 'Casa › Mercado', value: 'sub-1' }],
  isLoading: false,
  error: null,
};

const validValues = {
  name: 'Aluguel',
  value: '150000',
  direction: TransactionDirectionMap.OUT,
  account_id: 'account-1',
  credit_card_id: '',
  subcategory_id: '',
  kind: TransactionKindMap.CLOSED,
  start_date: '2026-11-28',
  end_date: '',
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: '1',
  week_day: '',
  day_of_month: '5',
  month: '',
  installments: '3',
  note: '',
};

function series(overrides: Record<string, unknown> = {}) {
  return TransactionSeries.tryCreate({
    id: 'series-1',
    kind: TransactionKindMap.CLOSED,
    name: 'Aluguel',
    value: 1500,
    account: {
      id: 'account-1',
      type: 'CHECKING',
      name: 'Conta',
      isActive: true,
      createdAt,
    },
    direction: TransactionDirectionMap.OUT,
    start_date: createdAt,
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    day_of_month: 5,
    installments: 3,
    createdAt,
    ...overrides,
  });
}

describe('TransactionSeriesForm', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts with the defaults of a new series', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toMatchObject({
      name: '',
      value: '',
      direction: TransactionDirectionMap.OUT,
      account_id: '',
      credit_card_id: '',
      subcategory_id: '',
      kind: TransactionKindMap.CLOSED,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
      frequency_interval: '1',
      week_day: '',
      day_of_month: '',
      month: '',
      installments: '',
      note: '',
    });
    expect(lastFormProps().initialValues?.start_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('prefills the stored series, keeping a null anchor empty', () => {
    render(
      <TransactionSeriesForm item={series()} options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />,
    );

    expect(lastFormProps().initialValues).toMatchObject({
      name: 'Aluguel',
      value: '150000',
      account_id: 'account-1',
      day_of_month: '5',
      installments: '3',
      week_day: '',
      month: '',
      start_date: '2026-01-01',
    });
  });

  it('prefills the anchors of a yearly series', () => {
    render(
      <TransactionSeriesForm
        item={series({ week_day: 1, month: 3 })}
        options={options}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(lastFormProps().initialValues).toMatchObject({ week_day: '1', month: '3' });
  });

  it('shows the loading placeholder of the account while the options load', () => {
    render(
      <TransactionSeriesForm
        options={options}
        isLoadingOptions
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    const account = (lastFormProps().fields ?? []).find((field) => field.name === 'account_id');
    expect(account?.placeholder).toBe('common.loading');
  });

  it('keeps the preview empty until the frequency is complete', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    act(() => lastFormProps().onChange?.({ target: { name: 'frequency_unit', value: '' } }));

    expect(screen.getByText('transactions.series.preview.empty')).toBeTruthy();
  });

  it('ignores a change event without a value', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(() => lastFormProps().onChange?.({ target: { name: 'name' } })).not.toThrow();
  });

  it('offers the kind and the frequency unit options', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const fields = lastFormProps().fields ?? [];
    expect(fields.find((field) => field.name === 'kind')?.options).toEqual([
      { value: TransactionKindMap.OPEN, label: 'transactions.series.kind.open' },
      { value: TransactionKindMap.CLOSED, label: 'transactions.series.kind.closed' },
    ]);
    expect(fields.find((field) => field.name === 'frequency_unit')?.options).toHaveLength(3);
  });

  it('shows the installment field for a closed series and the end date for an open one', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const closedFields = (lastFormProps().fields ?? []).map((field) => field.name);
    expect(closedFields).toContain('installments');
    expect(closedFields).not.toContain('end_date');

    act(() => lastFormProps().onChange?.({ target: { name: 'kind', value: TransactionKindMap.OPEN } }));

    const openFields = (lastFormProps().fields ?? []).map((field) => field.name);
    expect(openFields).toContain('end_date');
    expect(openFields).not.toContain('installments');
  });

  it('shows the week day, the month and the day of month according to the frequency', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const monthly = (lastFormProps().fields ?? []).map((field) => field.name);
    expect(monthly).toContain('day_of_month');
    expect(monthly).not.toContain('week_day');
    expect(monthly).not.toContain('month');

    act(() => lastFormProps().onChange?.({ target: { name: 'frequency_unit', value: TransactionFrequencyUnitMap.WEEK } }));
    const weekly = (lastFormProps().fields ?? []).map((field) => field.name);
    expect(weekly).toContain('week_day');
    expect(weekly).not.toContain('day_of_month');

    act(() => lastFormProps().onChange?.({ target: { name: 'frequency_unit', value: TransactionFrequencyUnitMap.YEAR } }));
    const yearly = (lastFormProps().fields ?? []).map((field) => field.name);
    expect(yearly).toContain('month');
    expect(yearly).toContain('day_of_month');
    expect(yearly).not.toContain('week_day');
  });

  it('ignores a change event without a field name', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(() => lastFormProps().onChange?.({ target: { value: 'x' } })).not.toThrow();
  });

  it('previews the next occurrences', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    act(() => lastFormProps().onChange?.({ target: { name: 'day_of_month', value: '5' } }));
    act(() => lastFormProps().onChange?.({ target: { name: 'start_date', value: '2026-11-28' } }));

    expect(screen.getByText('transactions.series.preview.title')).toBeTruthy();
  });

  it('submits the domain payload of a closed series', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.(validValues);

    expect(onSubmit).toHaveBeenCalledWith({
      id: undefined,
      kind: TransactionKindMap.CLOSED,
      name: 'Aluguel',
      note: undefined,
      value: 1500,
      direction: TransactionDirectionMap.OUT,
      account: { id: 'account-1' },
      credit_card: undefined,
      subcategory: undefined,
      start_date: new Date('2026-12-05T00:00:00.000Z'),
      end_date: undefined,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
      frequency_interval: 1,
      week_day: undefined,
      day_of_month: 5,
      month: undefined,
      installments: 3,
    });
  });

  it('keeps the note, the card and the subcategory when they are provided', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      ...validValues,
      note: 'Todo mês',
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        note: 'Todo mês',
        credit_card: { id: 'card-1' },
        subcategory: { id: 'sub-1' },
      }),
    );
  });

  it('defaults the kind, the name, the direction and the frequency unit when they are absent', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      value: '150000',
      account_id: 'account-1',
      frequency_interval: '1',
      start_date: '2026-11-28',
      installments: '3',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: TransactionKindMap.CLOSED,
        name: '',
        direction: TransactionDirectionMap.OUT,
        frequency_unit: TransactionFrequencyUnitMap.MONTH,
      }),
    );
  });

  it('falls back to the raw start date when the rule is incomplete', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      ...validValues,
      frequency_unit: '',
      start_date: '2026-11-28',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: new Date('2026-11-28T00:00:00.000Z') }),
    );
  });

  it('submits an open series with the end date and without installments', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    act(() => lastFormProps().onChange?.({ target: { name: 'kind', value: TransactionKindMap.OPEN } }));
    lastFormProps().onSuccess?.({
      ...validValues,
      kind: TransactionKindMap.OPEN,
      end_date: '2027-11-28',
      installments: '',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      kind: TransactionKindMap.OPEN,
      end_date: new Date('2027-11-28T00:00:00.000Z'),
      installments: undefined,
    }));
  });

  it('submits the month and the day of a yearly series', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    act(() => lastFormProps().onChange?.({ target: { name: 'frequency_unit', value: TransactionFrequencyUnitMap.YEAR } }));
    lastFormProps().onSuccess?.({
      ...validValues,
      frequency_unit: TransactionFrequencyUnitMap.YEAR,
      month: '3',
      day_of_month: '10',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ month: 3, day_of_month: 10 }),
    );
  });

  it('submits the week day of a weekly series', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    act(() => lastFormProps().onChange?.({ target: { name: 'frequency_unit', value: TransactionFrequencyUnitMap.WEEK } }));
    lastFormProps().onSuccess?.({
      ...validValues,
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
      week_day: '1',
      day_of_month: '',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      week_day: 1,
      day_of_month: undefined,
      start_date: new Date('2026-11-30T00:00:00.000Z'),
    }));
  });

  it('alerts for a money value that cannot be created', () => {
    const onSubmit = jest.fn();
    const spy = jest.spyOn(Money, 'tryCreate').mockReturnValue(Result.fail('x'));
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.(validValues);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.errors.invalid_value',
      position: 'top-right',
    });
    spy.mockRestore();
  });

  it('alerts when the typed account is not one of the options', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, account_id: 'conta-digitada' });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.errors.select_account',
      position: 'top-right',
    });
  });

  it('alerts for a frequency interval outside the allowed range', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, frequency_interval: '25' });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'transactions.series.form.interval_range',
    }));
  });

  it('rejects a non numeric frequency interval', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, frequency_interval: 'mensal' });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('requires the installments of a closed series', () => {
    const onSubmit = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, installments: '' });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.series.form.installments_required',
      position: 'top-right',
    });
  });

  it('alerts with the form message and with the module fallback', () => {
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    lastFormProps().onError?.({ errorMessage: 'campo inválido' });
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'campo inválido',
      position: 'top-right',
    });

    lastFormProps().onError?.({});
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'transactions.errors.form',
      position: 'top-right',
    });
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<TransactionSeriesForm options={options} onSubmit={jest.fn()} onCancel={onCancel} />);

    lastFormProps().actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('SeriesCreateForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useTransactionSeries).mockReturnValue({ persist } as never);
  });

  it('persists the series and closes on success', async () => {
    persist.mockResolvedValue({ id: 'series-1' });
    const onDone = jest.fn();
    render(<SeriesCreateForm options={options} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(persist).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it('stays open when the persist fails', async () => {
    persist.mockResolvedValue(undefined);
    const onDone = jest.fn();
    render(<SeriesCreateForm options={options} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(onDone).not.toHaveBeenCalled();
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<SeriesCreateForm options={options} onCancel={onCancel} onDone={jest.fn()} />);

    lastFormProps().actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('SeriesEditView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads the series by identifier and renders the form', async () => {
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={jest.fn()} />);

    expect(screen.getByText('transactions.series.edit_title')).toBeTruthy();
    expect(lastFormProps().initialValues).toMatchObject({ name: 'Aluguel' });
  });

  it('reports a series that could not be loaded', async () => {
    const onNotFound = jest.fn();
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: null,
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(undefined),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={onNotFound} onCancel={jest.fn()} onDone={jest.fn()} />);

    await Promise.resolve();

    expect(onNotFound).toHaveBeenCalledWith('transactions.series.not_found');
  });

  it('shows the loading text while the series is being fetched', () => {
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: null,
      isLoading: true,
      error: null,
      fetchById: jest.fn().mockResolvedValue(undefined),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={jest.fn()} />);

    expect(screen.getByText('transactions.series.loading')).toBeTruthy();
  });

  it('shows the load error', () => {
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: null,
      isLoading: false,
      error: 'boom',
      fetchById: jest.fn().mockResolvedValue(undefined),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={jest.fn()} />);

    expect(screen.getByText('boom')).toBeTruthy();
  });

  it('shows the options error', () => {
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(
      <SeriesEditView
        seriesId="series-1"
        options={{ ...options, error: 'transactions.errors.options' }}
        onNotFound={jest.fn()}
        onCancel={jest.fn()}
        onDone={jest.fn()}
      />,
    );

    expect(screen.getByText('transactions.errors.options')).toBeTruthy();
  });

  it('persists with the identifier of the series', async () => {
    persist.mockResolvedValue(series());
    const onDone = jest.fn();
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(persist).toHaveBeenCalledWith(expect.objectContaining({ id: 'series-1' }));
    expect(onDone).toHaveBeenCalled();
  });

  it('stays on the view when the persist returns nothing', async () => {
    persist.mockResolvedValue(undefined);
    const onDone = jest.fn();
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(onDone).not.toHaveBeenCalled();
  });

  it('opens the delete dialog and closes after a successful removal', async () => {
    remove.mockResolvedValue(true);
    const onDone = jest.fn();
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={onDone} />);

    (screen.getByText('transactions.series.delete.title').closest('button') as HTMLButtonElement).click();

    expect(openModal).toHaveBeenCalled();
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('series-1');

    expect(remove).toHaveBeenCalledWith('series-1');
    expect(closeModal).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it('does not close the view when the removal fails', async () => {
    remove.mockResolvedValue(false);
    const onDone = jest.fn();
    jest.mocked(useTransactionSeries).mockReturnValue({
      series: series(),
      isLoading: false,
      error: null,
      fetchById: jest.fn().mockResolvedValue(series()),
      persist,
      remove,
    } as never);

    render(<SeriesEditView seriesId="series-1" options={options} onNotFound={jest.fn()} onCancel={jest.fn()} onDone={onDone} />);

    (screen.getByText('transactions.series.delete.title').closest('button') as HTMLButtonElement).click();
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('series-1');

    expect(onDone).not.toHaveBeenCalled();
  });
});