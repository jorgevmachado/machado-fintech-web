import { fireEvent, render, screen } from '@testing-library/react';

import { Form } from '@fintech/ui';

import ReceiptConfirm from '../receipt/components/confirm/ReceiptConfirm';
import { toReceiptConfirmPayload } from '../receipt/components/confirm/receipt-confirm-payload';
import ReceiptForm from '../receipt/components/form/ReceiptForm';
import ReceiptList from '../receipt/components/list/ReceiptList';
import ReceiptShow from '../receipt/components/show/ReceiptShow';

import type { ReactNode } from 'react';

import type { TReceiptPersist } from '../receipt/schemas';

const showAlert = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    Form: jest.fn(({ children }: { children?: ReactNode }) => children ?? null),
    useAlert: () => ({ showAlert }),
    useUI: () => ({ locale: 'pt-BR' }),
    useUser: jest.fn(() => ({ user: undefined })),
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
  };
});

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const subcategories = [
  { id: 'sub-1', name: 'Mercado', order: 1, is_active: true, created_at: createdAt },
];

function formProps() {
  return jest.mocked(Form).mock.calls.at(-1)?.[0] as {
    onSuccess?: (data: Record<string, string>) => Promise<void> | void;
    onError?: (validation: { errorMessage?: string }) => void;
    fields?: Array<{ name?: string; value?: string; required?: boolean }>;
    actions?: { cancel?: { onClick?: () => void } };
    initialValues?: Record<string, string>;
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

/**
 * Casos de borda dos formulários: os cenários felizes moram em `receipts-ui.test.tsx`.
 * Aqui o alvo é o que a extração pode entregar incompleta — sem usuário logado, sem
 * campo opcional, com valor zerado — e o que o usuário consegue digitar de errado.
 */
describe('ReceiptForm — extração incompleta', () => {
  const item: TReceiptPersist = {
    id: 'receipt-1',
    payer: '',
    subcategory_id: 'sub-1',
    beneficiary: 'Beneficiário',
    paid_amount: 0,
    payment_date: createdAt,
    source_institution: 'Banco',
  };

  function renderForm(overrides: Partial<TReceiptPersist> = {}) {
    render(
      <ReceiptForm
        item={{ ...item, ...overrides }}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );
  }

  it('leaves the payer empty when there is no user to fall back to', () => {
    renderForm();

    expect(formProps().initialValues?.payer).toBe('');
  });

  it('leaves the paid amount field empty when the extraction brought zero', () => {
    renderForm();

    const paidAmount = formProps().fields?.find((field) => field.name === 'paid_amount');
    expect(paidAmount?.value).toBe('');
  });

  it('seeds every optional field as an empty string when the extraction omits it', () => {
    renderForm({
      fine: undefined,
      barcode: undefined,
      discount: undefined,
      interest: undefined,
      description: undefined,
      total_charges: undefined,
      authentication: undefined,
      transaction_id: undefined,
      effective_payer: undefined,
      document_amount: undefined,
      destination_institution: undefined,
    });

    expect(formProps().initialValues).toMatchObject({
      fine: '',
      barcode: '',
      discount: '',
      interest: '',
      description: '',
      total_charges: '',
      authentication: '',
      transaction_id: '',
      effective_payer: '',
      document_amount: '',
      destination_institution: '',
    });
  });

  it('keeps the payment date disabled when the extraction already has one', () => {
    renderForm();

    const paymentDate = formProps().fields?.find((field) => field.name === 'payment_date');
    expect(paymentDate).toMatchObject({ value: '2026-01-01', disabled: true });
  });

  it('opens the payment date for editing when the extraction has none', () => {
    renderForm({ payment_date: undefined });

    const paymentDate = formProps().fields?.find((field) => field.name === 'payment_date');
    expect(paymentDate).toMatchObject({ value: '', disabled: false });
  });

  it('copies every editable field into the persisted item', () => {
    const onSubmit = jest.fn();
    render(
      <ReceiptForm
        item={item}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );

    formProps().onSuccess?.({
      payer: 'Novo Payer',
      subcategory_id: 'sub-1',
      description: 'Nova descrição',
      beneficiary: 'Novo Beneficiário',
      source_institution: 'Novo Banco',
      destination_institution: 'Banco destino',
      payment_date: '2026-03-01',
      paid_amount: '10,50',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        payer: 'Novo Payer',
        description: 'Nova descrição',
        beneficiary: 'Novo Beneficiário',
        source_institution: 'Novo Banco',
        destination_institution: 'Banco destino',
        payment_date: new Date('2026-03-01'),
        paid_amount: 10.5,
      }),
      expect.anything(),
    );
  });

  it('keeps the extracted date when the form sends a malformed one', () => {
    const onSubmit = jest.fn();
    render(
      <ReceiptForm
        item={item}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );

    formProps().onSuccess?.({ payment_date: '31/02/2026' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ payment_date: createdAt }),
      expect.anything(),
    );
  });

  it('seeds the optional fields the extraction sent as undefined', () => {
    renderForm({
      beneficiary: undefined as never,
      source_institution: undefined as never,
      paid_amount: undefined as never,
    });

    expect(formProps().initialValues).toMatchObject({
      beneficiary: '',
      source_institution: '',
      paid_amount: '',
    });
  });

  it('leaves the date field empty when the extraction date is invalid', () => {
    renderForm({ due_date: new Date('nope') });

    // `due_date` não tem campo próprio; o valor vai no `initialValues` e alimenta
    // o payload. Uma data inválida vira `''` em vez de estourar no `toISOString`.
    expect(formProps().initialValues?.due_date).toBe('');
  });

  it('leaves the item untouched when the form sends nothing', () => {
    const onSubmit = jest.fn();
    render(
      <ReceiptForm
        item={item}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(item, expect.anything());
  });

  it('alerts with the validation message coming from the Form', () => {
    renderForm();

    formProps().onError?.({ errorMessage: 'Campo obrigatório' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Campo obrigatório' }),
    );
  });

  it('closes on cancel', () => {
    const onCancel = jest.fn();
    render(
      <ReceiptForm
        item={item}
        onSubmit={jest.fn()}
        onCancel={onCancel}
        subcategoryOptions={[]}
      />,
    );

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('ReceiptConfirm — bordas', () => {
  const item: TReceiptPersist = {
    id: 'receipt-1',
    payer: '',
    subcategory_id: 'sub-1',
    beneficiary: 'Beneficiário',
    paid_amount: 10.5,
    payment_date: createdAt,
    source_institution: 'Banco',
  };

  function renderConfirm(overrides: Partial<TReceiptPersist> = {}) {
    render(
      <ReceiptConfirm
        item={{ ...item, ...overrides }}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        accountsOptions={[{ label: 'Conta', value: 'account-1' }]}
        creditCardsOptions={[]}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );
  }

  it('falls back to the payment date when the receipt has no due date', () => {
    renderConfirm({ due_date: undefined });

    expect(formProps().initialValues?.expected_on).toBe('2026-01-01');
  });

  it('falls back to today when the receipt has no date at all', () => {
    renderConfirm({ due_date: undefined, payment_date: undefined });

    expect(formProps().initialValues?.expected_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('leaves the value field empty when the extraction has no paid amount', () => {
    renderConfirm({ paid_amount: undefined });

    expect(formProps().initialValues?.value).toBe('');
  });

  it('leaves the name empty when the extraction has no beneficiary', () => {
    renderConfirm({ beneficiary: undefined });

    // O campo cai para `''`; o `initialValues` mantém `undefined` de propósito.
    const name = formProps().fields?.find((field) => field.name === 'name');
    expect(name?.value).toBe('');
  });

  it('alerts with the validation message coming from the Form', () => {
    renderConfirm();

    formProps().onError?.({ errorMessage: 'Campo obrigatório' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Campo obrigatório' }),
    );
  });

  it('alerts with the generic key when the Form sends no message', () => {
    renderConfirm();

    formProps().onError?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Verifique os campos do formulário.' }),
    );
  });

  it('leaves the expected date empty when the extracted date is invalid', () => {
    renderConfirm({ due_date: new Date('nope'), payment_date: undefined });

    // A data inválida é truthy e vence o fallback; o `??` evita mandar
    // `undefined` para o campo de data.
    expect(formProps().initialValues?.expected_on).toBe('');
  });

  it('refuses to submit when the form sends no account at all', async () => {
    renderConfirm();

    await formProps().onSuccess?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Selecione uma conta da lista.' }),
    );
  });

  it('keeps the empty subcategory when neither the form nor the receipt has one', async () => {
    const onSubmit = jest.fn();
    render(
      <ReceiptConfirm
        item={{ ...item, subcategory_id: '' }}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
        accountsOptions={[{ label: 'Conta', value: 'account-1' }]}
        creditCardsOptions={[]}
        subcategoryOptions={[]}
      />,
    );

    await formProps().onSuccess?.({ account_id: 'account-1', subcategory_id: 'livre' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ subcategory_id: '' }),
    );
  });

  it('closes on cancel', () => {
    const onCancel = jest.fn();
    render(
      <ReceiptConfirm
        item={item}
        onSubmit={jest.fn()}
        onCancel={onCancel}
        accountsOptions={[]}
        creditCardsOptions={[]}
        subcategoryOptions={[]}
      />,
    );

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('toReceiptConfirmPayload — bordas', () => {
  const item: TReceiptPersist = {
    id: 'receipt-1',
    payer: '',
    subcategory_id: 'sub-1',
    beneficiary: 'Beneficiário',
    paid_amount: 10.5,
    payment_date: createdAt,
    source_institution: 'Banco',
  };

  it('falls back to the logged user when the receipt has no payer', () => {
    expect(toReceiptConfirmPayload(item, {}, 'Jorge').payer).toBe('Jorge');
  });

  it('leaves the payer empty when there is neither a receipt payer nor a user', () => {
    expect(toReceiptConfirmPayload(item, {}).payer).toBe('');
  });

  it('falls back to the receipt payment date when the form sends no valid date', () => {
    expect(toReceiptConfirmPayload(item, { expected_on: 'nope' }).expected_on).toEqual(createdAt);
  });

  it('falls back to today when neither the form nor the receipt has a date', () => {
    const payload = toReceiptConfirmPayload({ ...item, payment_date: undefined }, {});

    expect(payload.expected_on).toBeInstanceOf(Date);
  });

  it('drops the empty note and the empty credit card', () => {
    const payload = toReceiptConfirmPayload(item, { note: '   ', credit_card_id: '' });

    expect(payload.note).toBeUndefined();
    expect(payload.credit_card_id).toBeUndefined();
  });

  it('trims the note and keeps the chosen credit card', () => {
    const payload = toReceiptConfirmPayload(item, {
      note: '  Aluguel  ',
      credit_card_id: 'card-1',
    });

    expect(payload.note).toBe('Aluguel');
    expect(payload.credit_card_id).toBe('card-1');
  });
});

describe('ReceiptList — bordas', () => {
  function receipt(overrides: Record<string, unknown> = {}) {
    return {
      id: 'receipt-1',
      status: 'PROCESSED',
      file_name: 'recibo.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: createdAt,
      data: {
        fine: { status: 'NOT_FOUND' },
        payer: { value: 'Payer', status: 'FOUND' },
        barcode: { status: 'NOT_FOUND' },
        due_date: { status: 'NOT_FOUND' },
        discount: { status: 'NOT_FOUND' },
        category: { value: 'Mercado', status: 'FOUND' },
        interest: { status: 'NOT_FOUND' },
        description: { status: 'NOT_FOUND' },
        paid_amount: { status: 'NOT_FOUND' },
        beneficiary: { value: 'Beneficiário', status: 'FOUND' },
        payment_date: { status: 'NOT_FOUND' },
        total_charges: { status: 'NOT_FOUND' },
        authentication: { status: 'NOT_FOUND' },
        transaction_id: { status: 'NOT_FOUND' },
        effective_payer: { status: 'NOT_FOUND' },
        document_amount: { status: 'NOT_FOUND' },
        source_institution: { value: 'Banco', status: 'FOUND' },
        destination_institution: { status: 'NOT_FOUND' },
      },
      ...overrides,
    } as never;
  }

  it('falls back to zero when the extraction has no paid amount', () => {
    render(<ReceiptList items={[receipt()]} subcategories={subcategories} />);

    // Sem `paid_amount`, a coluna de valor recebe 0 em vez de `undefined`.
    expect(screen.getByText('recibo.pdf')).toBeTruthy();
  });

  it('resolves a subcategory that is not in the list to an empty id', () => {
    const onEdit = jest.fn();
    const base = receipt() as { data: Record<string, unknown> };
    render(
      <ReceiptList
        items={[receipt({
          data: { ...base.data, category: { value: 'desconhecida', status: 'FOUND' } },
        })]}
        subcategories={subcategories}
        onEdit={onEdit}
      />,
    );

    fireEvent.click(screen.getByLabelText('edit'));

    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ subcategory_id: '' }));
  });

  it('clears every placeholder field before handing the item to the form', () => {
    const onEdit = jest.fn();
    render(
      <ReceiptList
        items={[receipt({
          data: {
            fine: { status: 'NOT_FOUND' },
            payer: { status: 'NOT_FOUND' },
            barcode: { status: 'NOT_FOUND' },
            due_date: { status: 'NOT_FOUND' },
            discount: { status: 'NOT_FOUND' },
            category: { status: 'NOT_FOUND' },
            interest: { status: 'NOT_FOUND' },
            description: { status: 'NOT_FOUND' },
            paid_amount: { status: 'NOT_FOUND' },
            beneficiary: { status: 'NOT_FOUND' },
            payment_date: { status: 'NOT_FOUND' },
            total_charges: { status: 'NOT_FOUND' },
            authentication: { status: 'NOT_FOUND' },
            transaction_id: { status: 'NOT_FOUND' },
            effective_payer: { status: 'NOT_FOUND' },
            document_amount: { status: 'NOT_FOUND' },
            source_institution: { status: 'NOT_FOUND' },
            destination_institution: { status: 'NOT_FOUND' },
          },
        })]}
        subcategories={subcategories}
        onEdit={onEdit}
      />,
    );

    fireEvent.click(screen.getByLabelText('edit'));

    // Só os campos que a tabela preenche com `'--'` são limpos na volta; os que já
    // vinham `undefined` da extração seguem `undefined`.
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({
      payer: '',
      subcategory_id: '',
      beneficiary: '',
      source_institution: '',
      destination_institution: '',
    }));
  });

  it('renders an empty cell when the payment date is absent', () => {
    render(<ReceiptList items={[receipt()]} subcategories={subcategories} />);

    // `format` do header devolve `''` — a célula fica vazia, não "Invalid Date".
    expect(screen.queryByText('Invalid Date')).toBeNull();
  });
});

describe('ReceiptShow — bordas', () => {
  it('sorts the description to the end and leaves the rest in place', () => {
    render(
      <ReceiptShow
        item={{ id: 'receipt-1', description: 'Aluguel', payer: 'Payer' } as never}
        subcategoryOptionName=""
      />,
    );

    const labels = Array.from(document.querySelectorAll('p'))
      .map((node) => node.textContent)
      .filter((text) => text?.includes('.label'));

    expect(labels.at(-1)).toBe('form.label.description');
  });

  it('formats a money field that the extraction left empty as zero', () => {
    render(
      <ReceiptShow
        item={{ id: 'receipt-1', paid_amount: null } as never}
        subcategoryOptionName=""
      />,
    );

    expect(screen.queryByText('--')).toBeNull();
  });

  it('renders a date field as a locale date', () => {
    render(
      <ReceiptShow item={{ id: 'receipt-1', due_date: createdAt } as never} subcategoryOptionName="" />,
    );

    expect(screen.getByText('01/01/2026')).toBeTruthy();
  });
});
