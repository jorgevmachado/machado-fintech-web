import { render, screen } from '@testing-library/react';

import { Result } from '@fintech/shared';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { StatementSourceMap } from '../../statement/enum';
import { Statement } from '../../statement/schemas';
import ScheduledOccurrenceView from '../components/ScheduledOccurrenceView';
import { scheduledTransactionBffService } from '../services/bff';

import type { ReactNode } from 'react';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();
const onCancel = jest.fn();
const onDone = jest.fn();
const onEditSeries = jest.fn();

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

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  actions: { cancel: { onClick: () => void } };
  initialValues?: Record<string, string>;
};

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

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
    id: 'series-1:1',
    name: 'Aluguel',
    value: 1500,
    source: StatementSourceMap.PROJECTED,
    status: TransactionStatusMap.PENDING,
    account,
    direction: TransactionDirectionMap.OUT,
    expected_on: expectedOn,
    occurrence_on: expectedOn,
    occurrence_index: 1,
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
    ...overrides,
  });
}

const options = {
  accounts: [{ label: 'Conta', value: 'account-1' }],
  creditCards: [],
  subcategories: [],
  isLoading: false,
  error: null,
};

const validValues = {
  name: 'Aluguel',
  value: '150000',
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
  status: TransactionStatusMap.SETTLED,
  settled_on: '2026-11-12',
  account_id: 'account-1',
  credit_card_id: '',
  subcategory_id: '',
  note: '',
};

function renderView(item = entry()) {
  return render(
    <ScheduledOccurrenceView
      entry={item}
      options={options}
      onCancel={onCancel}
      onDone={onDone}
      onEditSeries={onEditSeries}
    />,
  );
}

describe('ScheduledOccurrenceView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(scheduledTransactionBffService, 'createOccurrence').mockResolvedValue(Result.ok({} as never));
    jest.spyOn(scheduledTransactionBffService, 'updateOccurrence').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(scheduledTransactionBffService, 'deleteOccurrence').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  it('fills the form from the statement entry', () => {
    renderView();

    expect(lastFormProps().initialValues).toMatchObject({
      name: 'Aluguel',
      value: '150000',
      account_id: 'account-1',
      expected_on: '2026-11-10',
    });
  });

  it('falls back to the expected date when the occurrence has none', async () => {
    renderView(entry({ occurrence_on: undefined }));

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduledTransactionBffService.createOccurrence).toHaveBeenCalledWith(
      'series-1',
      expect.objectContaining({ occurrence_on: expectedOn }),
    );
  });

  it('creates the occurrence when it was never stored', async () => {
    renderView();

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduledTransactionBffService.createOccurrence).toHaveBeenCalledWith(
      'series-1',
      expect.objectContaining({ occurrence_index: 1, occurrence_on: expectedOn }),
    );
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.scheduled.save_success',
    });
    expect(onDone).toHaveBeenCalled();
  });

  it('updates the occurrence when it is already stored', async () => {
    renderView(entry({ id: 'occurrence-1' }));

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduledTransactionBffService.updateOccurrence).toHaveBeenCalledWith(
      'series-1',
      'occurrence-1',
      expect.anything(),
    );
  });

  it('alerts when the entry has no series', async () => {
    renderView(entry({ occurrence_index: undefined }));

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();

    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.scheduled.errors.missing_series',
    });
    expect(scheduledTransactionBffService.createOccurrence).not.toHaveBeenCalled();
  });

  it('alerts and does not close when the save fails', async () => {
    jest.mocked(scheduledTransactionBffService.createOccurrence).mockResolvedValue(Result.fail('boom'));
    renderView();

    lastFormProps().onSuccess?.(validValues);
    await Promise.resolve();
    await Promise.resolve();

    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('opens the series edit view', () => {
    renderView();

    screen.getByText('transactions.scheduled.edit_series').closest('button')?.click();

    expect(onEditSeries).toHaveBeenCalled();
  });

  it('offers the revert action only for a stored occurrence', () => {
    const { unmount } = renderView();
    expect(screen.queryByText('transactions.scheduled.revert.action')).toBeNull();
    unmount();

    renderView(entry({ id: 'occurrence-1' }));
    expect(screen.getByText('transactions.scheduled.revert.action')).toBeTruthy();
  });

  it('reverts a stored occurrence through the delete dialog', async () => {
    renderView(entry({ id: 'occurrence-1' }));

    screen.getByText('transactions.scheduled.revert.action').closest('button')?.click();
    expect(openModal).toHaveBeenCalled();

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('occurrence-1');

    expect(scheduledTransactionBffService.deleteOccurrence).toHaveBeenCalledWith('series-1', 'occurrence-1');
    expect(closeModal).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it('alerts when the revert fails', async () => {
    jest.mocked(scheduledTransactionBffService.deleteOccurrence).mockResolvedValue(Result.fail('boom'));
    renderView(entry({ id: 'occurrence-1' }));

    screen.getByText('transactions.scheduled.revert.action').closest('button')?.click();
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('occurrence-1');

    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('shows the options error', () => {
    render(
      <ScheduledOccurrenceView
        entry={entry()}
        options={{ ...options, error: 'transactions.errors.options' }}
        onCancel={onCancel}
        onDone={onDone}
        onEditSeries={onEditSeries}
      />,
    );

    expect(screen.getByText('transactions.errors.options')).toBeTruthy();
  });

  it('cancels through the form action', () => {
    renderView();

    lastFormProps().actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});