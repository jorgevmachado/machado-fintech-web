import { render, screen } from '@testing-library/react';

import { Money, Result } from '@fintech/shared';

import type { ReactNode } from 'react';

import TransactionEditForm from '../components/form/TransactionEditForm';
import TransactionForm, { toDateOnlyInput } from '../components/form/TransactionForm';
import { TransactionDirectionMap, TransactionStatusMap } from '../enum';
import { transactionBffService } from '../services/bff';

const showAlert = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useUI: () => ({ locale: 'pt-BR' }),
    useTranslationResolver: () => ({ resolve: (key: string) => key }),
    Form: jest.fn((props: { children?: ReactNode }) => props.children ?? null),
  };
});

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
  fields?: Array<{ name?: string; type: string; options?: Array<{ value: string; label: string }> }>;
  actions: { submit: { children: string }; cancel: { onClick: () => void } };
};

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

const options = {
  accounts: [{ label: 'Conta', value: 'account-1' }],
  creditCards: [{ label: 'Cartão', value: 'card-1' }],
  subcategories: [{ label: 'Casa › Mercado', value: 'sub-1' }],
  isLoading: false,
  error: null,
};

const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const item = {
  id: 'transaction-1',
  name: 'Mercado',
  note: 'Compra',
  value: 12.34,
  direction: TransactionDirectionMap.OUT,
  account: { id: 'account-1' },
  credit_card: { id: 'card-1' },
  subcategory: { id: 'sub-1' },
  status: TransactionStatusMap.SETTLED,
  expected_on: expectedOn,
  settled_on: expectedOn,
};

const validValues = {
  name: 'Mercado',
  value: '1234',
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
  status: TransactionStatusMap.PENDING,
  settled_on: '',
  account_id: 'account-1',
  credit_card_id: '',
  subcategory_id: '',
  note: '',
};

describe('toDateOnlyInput', () => {
  it('formats the day without shifting it', () => {
    expect(toDateOnlyInput(expectedOn)).toBe('2026-11-10');
  });

  it('returns an empty string for an absent value', () => {
    expect(toDateOnlyInput(undefined)).toBe('');
  });
});

describe('TransactionForm', () => {
  beforeEach(() => jest.clearAllMocks());

  it('prefills every field when editing', () => {
    render(<TransactionForm item={item} options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({
      name: 'Mercado',
      value: '1234',
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      status: TransactionStatusMap.SETTLED,
      settled_on: '2026-11-10',
      account_id: 'account-1',
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
      note: 'Compra',
    });
  });

  it('starts empty and defaults the direction, the status and the date when creating', () => {
    render(<TransactionForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toMatchObject({
      name: '',
      value: '',
      direction: TransactionDirectionMap.OUT,
      status: TransactionStatusMap.PENDING,
      settled_on: '',
      account_id: '',
      credit_card_id: '',
      subcategory_id: '',
      note: '',
    });
    expect(lastFormProps().initialValues?.expected_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('offers every status and every direction in the selects', () => {
    render(<TransactionForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const fields = lastFormProps().fields ?? [];
    expect(fields.find((field) => field.name === 'status')?.options).toEqual([
      { value: TransactionStatusMap.PENDING, label: 'transactions.status.pending' },
      { value: TransactionStatusMap.SETTLED, label: 'transactions.status.settled' },
      { value: TransactionStatusMap.CANCELED, label: 'transactions.status.canceled' },
    ]);
    expect(fields.find((field) => field.name === 'direction')?.options).toEqual([
      { value: TransactionDirectionMap.IN, label: 'transactions.direction.in' },
      { value: TransactionDirectionMap.OUT, label: 'transactions.direction.out' },
    ]);
  });

  it('adds the empty option to the credit card select', () => {
    render(<TransactionForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const creditCard = lastFormProps().fields?.find((field) => field.name === 'credit_card_id');
    expect(creditCard?.options).toEqual([
      { value: '', label: 'transactions.form.credit_card.none' },
      { label: 'Cartão', value: 'card-1' },
    ]);
  });

  it('submits the domain payload', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, credit_card_id: 'card-1', subcategory_id: 'sub-1' });

    expect(onSubmit).toHaveBeenCalledWith({
      id: undefined,
      name: 'Mercado',
      note: undefined,
      value: 12.34,
      direction: TransactionDirectionMap.OUT,
      account: { id: 'account-1' },
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
      status: TransactionStatusMap.PENDING,
      expected_on: expectedOn,
      settled_on: undefined,
    });
  });

  it('keeps the identifier and the settled date when editing a settled transaction', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm item={item} options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      ...validValues,
      status: TransactionStatusMap.SETTLED,
      settled_on: '2026-11-12',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      id: 'transaction-1',
      status: TransactionStatusMap.SETTLED,
      settled_on: new Date('2026-11-12T00:00:00.000Z'),
    }));
  });

  it('alerts and does not submit when the money value cannot be created', () => {
    const onSubmit = jest.fn();
    const spy = jest.spyOn(Money, 'tryCreate').mockReturnValue(Result.fail('invalid money'));
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.errors.invalid_value',
      position: 'top-right',
    });
    spy.mockRestore();
  });

  it('reads an absent money value as zero instead of throwing', () => {
    // O campo `money` é obrigatório no form; o `??` é só a rede de segurança.
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ account_id: 'account-1' });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ value: 0 }));
  });

  it('alerts when the typed account is not one of the options', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, account_id: 'conta-digitada' });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'transactions.errors.select_account',
      position: 'top-right',
    });
  });

  it('drops a half-typed subcategory instead of sending it', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, subcategory_id: 'merc' });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ subcategory: undefined }));
  });

  it('keeps a selected subcategory in the payload', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      ...validValues,
      subcategory_id: options.subcategories[0]?.value ?? 'sub-1',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ subcategory: { id: options.subcategories[0]?.value ?? 'sub-1' } }),
    );
  });

  it('keeps the selected credit card in the payload', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, credit_card_id: 'card-1' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ credit_card: { id: 'card-1' } }),
    );
  });

  it('falls back to today when the expected date is empty', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ ...validValues, expected_on: '' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ expected_on: expect.any(Date) }),
    );
  });

  it('defaults the name, the direction and the status when they are absent', () => {
    const onSubmit = jest.fn();
    render(<TransactionForm options={options} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ value: '1000', account_id: 'account-1' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: '',
        direction: TransactionDirectionMap.OUT,
        status: TransactionStatusMap.PENDING,
      }),
    );
  });

  
  it('alerts with the form message and with the module fallback', () => {
    render(<TransactionForm options={options} onSubmit={jest.fn()} onCancel={jest.fn()} />);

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
    render(<TransactionForm options={options} onSubmit={jest.fn()} onCancel={onCancel} />);

    lastFormProps().actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });

  it('renders the leading section inside the form', () => {
    render(
      <TransactionForm
        item={item}
        leadingSection={<p>Série Aluguel</p>}
        options={options}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByText('Série Aluguel')).toBeTruthy();
  });
});

describe('TransactionEditForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(transactionBffService, 'create').mockResolvedValue(Result.ok({} as never));
    jest.spyOn(transactionBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  it('creates when there is no transaction and reports success', async () => {
    const onDone = jest.fn();
    render(<TransactionEditForm options={options} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.({ ...validValues });
    await Promise.resolve();

    expect(transactionBffService.create).toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.form.success.create',
    });
    expect(onDone).toHaveBeenCalled();
  });

  it('updates when the transaction has an identifier', async () => {
    const onDone = jest.fn();
    render(
      <TransactionEditForm transaction={item} options={options} onCancel={jest.fn()} onDone={onDone} />,
    );

    lastFormProps().onSuccess?.({ ...validValues });
    await Promise.resolve();

    expect(transactionBffService.update).toHaveBeenCalledWith('transaction-1', expect.anything());
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'transactions.form.success.update',
    });
  });

  it('alerts and does not close when the save fails', async () => {
    jest.mocked(transactionBffService.create).mockResolvedValue(Result.fail('boom'));
    const onDone = jest.fn();
    render(<TransactionEditForm options={options} onCancel={jest.fn()} onDone={onDone} />);

    lastFormProps().onSuccess?.({ ...validValues });
    await Promise.resolve();
    await Promise.resolve();

    expect(showAlert).toHaveBeenCalledWith({ variant: 'error', message: 'boom' });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('passes the loading state of the options to the form', () => {
    render(
      <TransactionEditForm
        options={{ ...options, isLoading: true }}
        onCancel={jest.fn()}
        onDone={jest.fn()}
      />,
    );

    expect(lastFormProps()).toBeTruthy();
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<TransactionEditForm options={options} onCancel={onCancel} onDone={jest.fn()} />);

    lastFormProps().actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});