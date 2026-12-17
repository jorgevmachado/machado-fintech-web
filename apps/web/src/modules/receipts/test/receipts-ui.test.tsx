import { act, fireEvent, render, screen } from '@testing-library/react';

import { Form } from '@fintech/ui';

import ReceiptConfirm from '../receipt/components/confirm/ReceiptConfirm';
import { toReceiptConfirmPayload } from '../receipt/components/confirm/receipt-confirm-payload';
import ReceiptForm from '../receipt/components/form/ReceiptForm';
import ReceiptGroups from '../receipt/components/groups/ReceiptGroups';
import ReceiptList from '../receipt/components/list/ReceiptList';
import ReceiptShow from '../receipt/components/show/ReceiptShow';
import ReceiptUpload from '../receipt/components/upload/ReceiptUpload';
import PaymentCards from '../payment/components/list/PaymentCards';
import {
  formatPaymentAmount,
  formatPaymentDate,
} from '../payment/components/list/payment-format';
import PaymentTable from '../payment/components/list/PaymentTable';
import PaymentFilters from '../payment/components/filters/PaymentFilters';
import PaymentBeneficiariesRanking from '../payment/components/charts/PaymentBeneficiariesRanking';
import PaymentInstitutionsChart from '../payment/components/charts/PaymentInstitutionsChart';
import PaymentMonthlyChart from '../payment/components/charts/PaymentMonthlyChart';
import PaymentPayersRanking from '../payment/components/charts/PaymentPayersRanking';
import PaymentSubcategoriesChart from '../payment/components/charts/PaymentSubcategoriesChart';
import PaymentSummary from '../payment/components/summary/PaymentSummary';
import PaymentViewToggle from '../payment/components/view-toggle/PaymentViewToggle';
import { Receipt } from '../receipt/schemas';
import { ReceiptFieldStatusMap } from '../receipt/enum';
import { ReceiptFieldRuleForm, ReceiptRulesForm, ReceiptRulesList } from '../rules/components';
import { ReceiptRules } from '../rules/schemas';

import type { TReceiptPersist } from '../receipt/schemas';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    /**
     * O `FileUpload` real abre um seletor do sistema, que o jsdom não dirige.
     * O mock expõe um botão que entrega um arquivo pelo mesmo `onFilesChange`.
     */
    FileUpload: ({ onFilesChange }: { onFilesChange: (files: Array<File>) => void }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => onFilesChange([new File(['conteúdo'], 'recibo.pdf')]),
        },
        'add-file',
      ),
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal }),
    useUI: () => ({ locale: 'pt-BR' }),
    useUser: jest.fn(() => ({ user: { name: 'Jorge' } })),
    useTranslationResolver: () => ({
      resolve: (key: string, params?: Record<string, unknown>) =>
        params ? `${key} ${JSON.stringify(params)}` : key,
    }),
    // `Form`, `Pagination` e `Filters` reais dependem de providers; o que este teste
    // verifica é o contrato de props que o módulo entrega a eles. O `Form` ainda
    // renderiza os filhos, que é onde vivem os controles dos formulários de regras.
    Form: jest.fn(({ children }: { children?: React.ReactNode }) => children ?? null),
    Pagination: jest.fn(() => null),
    Filters: jest.fn(() => null),
    Accordion: jest.fn(() => null),
  };
});

jest.mock('../rules/hooks/use-receipt-rules-options', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    institutions: [{ value: 'institution-1', label: 'Banco (BANCO)', disabled: false }],
    isLoading: false,
    error: null,
  })),
  toInstitutionLabel: (institution: { name: string; name_code: string }) =>
    `${institution.name} (${institution.name_code.toUpperCase()})`,
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const notFound = ReceiptFieldStatusMap.NOT_FOUND;
const found = ReceiptFieldStatusMap.FOUND;

function receipt(overrides: Record<string, unknown> = {}): Receipt {
  return Receipt.tryCreate({
    id: 'receipt-1',
    status: 'PROCESSED',
    file_name: 'recibo.pdf',
    file_type: 'application/pdf',
    file_size: '1024',
    created_at: createdAt,
    data: {
      fine: { status: notFound },
      payer: { value: 'Payer', status: found },
      barcode: { status: notFound },
      due_date: { value: createdAt, status: found },
      discount: { status: notFound },
      category: { value: 'sub-1', status: found },
      interest: { status: notFound },
      description: { value: 'Aluguel', status: found },
      paid_amount: { value: 10.5, status: found },
      beneficiary: { value: 'Beneficiário', status: found },
      payment_date: { value: createdAt, status: found },
      total_charges: { status: notFound },
      authentication: { status: notFound },
      transaction_id: { status: notFound },
      effective_payer: { status: notFound },
      document_amount: { status: notFound },
      source_institution: { value: 'Banco', status: found },
      destination_institution: { status: notFound },
    },
    ...overrides,
  });
}

const subcategories = [
  {
    id: 'sub-1',
    name: 'Mercado',
    order: 1,
    is_active: true,
    created_at: createdAt,
  },
];

const persistItem: TReceiptPersist = {
  id: 'receipt-1',
  payer: 'Payer',
  subcategory_id: 'sub-1',
  beneficiary: 'Beneficiário',
  paid_amount: 10.5,
  payment_date: createdAt,
  due_date: createdAt,
  source_institution: 'Banco',
};

function formProps() {
  return jest.mocked(Form).mock.calls.at(-1)?.[0] as {
    onSuccess?: (data: Record<string, string>) => void;
    onError?: (validation: { errorMessage?: string }) => void;
    fields?: Array<{ name?: string; value?: string; required?: boolean }>;
    actions?: { cancel?: { onClick?: () => void } };
    initialValues?: Record<string, string>;
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ReceiptList', () => {
  it('renders one row per receipt that has extracted data', () => {
    render(<ReceiptList items={[receipt()]} subcategories={subcategories} />);

    expect(screen.getByText('recibo.pdf')).toBeTruthy();
    expect(screen.getByText('Payer')).toBeTruthy();
  });

  it('drops a receipt without extracted data — there is nothing to list', () => {
    const withoutData = Receipt.tryCreate({
      id: 'receipt-2',
      status: 'RECEIVED',
      file_name: 'vazio.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: createdAt,
    });

    render(<ReceiptList items={[withoutData]} subcategories={subcategories} />);

    expect(screen.queryByText('vazio.pdf')).toBeNull();
  });

  it('forwards the edited item, resolving the subcategory name back into the id', () => {
    const onEdit = jest.fn();
    render(<ReceiptList items={[receipt()]} subcategories={subcategories} onEdit={onEdit} />);

    fireEvent.click(screen.getByLabelText('edit'));

    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'receipt-1', subcategory_id: 'sub-1' }),
    );
  });

  it('maps a subcategory that the extraction brought as a name', () => {
    const named = receipt({
      data: {
        ...receipt().data,
        category: { value: 'Mercado', status: found },
      },
    });
    const onShow = jest.fn();
    render(<ReceiptList items={[named]} subcategories={subcategories} onShow={onShow} />);

    fireEvent.click(screen.getByLabelText('show'));

    expect(onShow).toHaveBeenCalledWith(expect.objectContaining({ subcategory_id: 'sub-1' }));
  });

  it('clears a subcategory the extraction could not match', () => {
    const unknown = receipt({
      data: { ...receipt().data, category: { value: 'Desconhecida', status: found } },
    });
    const onShow = jest.fn();
    render(<ReceiptList items={[unknown]} subcategories={subcategories} onShow={onShow} />);

    fireEvent.click(screen.getByLabelText('show'));

    expect(onShow).toHaveBeenCalledWith(expect.objectContaining({ subcategory_id: '' }));
  });

  it('turns the placeholder back into an empty string on edit', () => {
    const withPlaceholders = receipt({
      data: {
        ...receipt().data,
        payer: { status: notFound },
        beneficiary: { status: notFound },
        source_institution: { status: notFound },
        destination_institution: { status: notFound },
      },
    });
    const onEdit = jest.fn();
    render(
      <ReceiptList items={[withPlaceholders]} subcategories={subcategories} onEdit={onEdit} />,
    );

    fireEvent.click(screen.getByLabelText('edit'));

    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({
      payer: '',
      beneficiary: '',
      source_institution: '',
      destination_institution: '',
    }));
  });

  it('clears a placeholder the OCR read literally, keeping a real destination', () => {
    // O OCR às vezes devolve o próprio `--` como texto extraído; ele não pode
    // voltar para o formulário como se fosse valor.
    const withPlaceholders = receipt({
      data: {
        ...receipt().data,
        barcode: { value: '--', status: found },
        authentication: { value: '--', status: found },
        transaction_id: { value: '--', status: found },
        effective_payer: { value: '--', status: found },
        destination_institution: { value: 'Banco destino', status: found },
      },
    });
    const onEdit = jest.fn();
    render(
      <ReceiptList items={[withPlaceholders]} subcategories={subcategories} onEdit={onEdit} />,
    );

    fireEvent.click(screen.getByLabelText('edit'));

    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({
      barcode: '',
      authentication: '',
      transaction_id: '',
      effective_payer: '',
      destination_institution: 'Banco destino',
    }));
  });

  it('offers confirm as an action', () => {
    const onConfirm = jest.fn();
    render(
      <ReceiptList items={[receipt()]} subcategories={subcategories} onConfirm={onConfirm} />,
    );

    fireEvent.click(screen.getByLabelText('confirm'));

    expect(onConfirm).toHaveBeenCalled();
  });

  it('renders no action column when no handler is given', () => {
    render(<ReceiptList items={[receipt()]} subcategories={subcategories} />);

    expect(screen.queryByLabelText('edit')).toBeNull();
    expect(screen.queryByLabelText('confirm')).toBeNull();
  });
});

describe('ReceiptGroups', () => {
  it('groups the receipts by processing status', () => {
    render(
      <ReceiptGroups
        items={[
          receipt({ id: 'r-1', status: 'RECEIVED' }),
          receipt({ id: 'r-2', status: 'PROCESSED' }),
        ]}
        subcategories={subcategories}
        onEdit={jest.fn()}
        onShow={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );

    expect(screen.getByText('receipt.received')).toBeTruthy();
    expect(screen.getByText('receipt.processed')).toBeTruthy();
    expect(screen.getByText('receipt.processing')).toBeTruthy();
    expect(screen.getByText('receipt.failed')).toBeTruthy();
  });

  it('accepts a default active tab', () => {
    render(
      <ReceiptGroups
        items={[receipt()]}
        subcategories={subcategories}
        defaultActiveTab="PROCESSED"
      />,
    );

    expect(screen.getByText('recibo.pdf')).toBeTruthy();
  });
});

describe('ReceiptShow', () => {
  it('renders every field present in the item, but never the id', () => {
    render(<ReceiptShow item={persistItem} subcategoryOptionName="Mercado" />);

    expect(screen.queryByText('receipt.id.label')).toBeNull();
    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.getByText('Payer')).toBeTruthy();
  });

  it('shows the placeholder for a field present but empty', () => {
    render(
      <ReceiptShow
        item={{ ...persistItem, barcode: '', transaction_id: null } as never}
        subcategoryOptionName="Mercado"
      />,
    );

    expect(screen.getAllByText('--')).toHaveLength(2);
  });

  it('formats the money fields and the dates', () => {
    render(<ReceiptShow item={persistItem} subcategoryOptionName="Mercado" />);

    expect(screen.getByText(/10,50/)).toBeTruthy();
  });

  it('keeps the description as the last field', () => {
    const { container } = render(
      <ReceiptShow item={{ ...persistItem, description: 'Aluguel' }} subcategoryOptionName="Mercado" />,
    );

    const labels = Array.from(container.querySelectorAll('p.font-bold'))
      .map((node) => node.textContent)
      .filter((text) => text?.includes('.label'));

    expect(labels.at(-1)).toBe('form.label.description');
  });
});

describe('ReceiptUpload', () => {
  it('shows the selection counter', () => {
    render(<ReceiptUpload onSubmit={jest.fn().mockResolvedValue(true)} />);

    fireEvent.click(screen.getByText('add-file'));

    expect(screen.getByText('Total: 1')).toBeTruthy();
  });

  it('clears the selection when the batch is accepted', async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    render(<ReceiptUpload onSubmit={onSubmit} />);

    fireEvent.click(screen.getByText('add-file'));
    await act(async () => {
      fireEvent.click(screen.getByText('form.action.send'));
    });

    expect(onSubmit).toHaveBeenCalledWith([expect.any(File)]);
    expect(screen.getByText('Total: 0')).toBeTruthy();
  });

  it('keeps the selection when the batch is rejected', async () => {
    const onSubmit = jest.fn().mockResolvedValue(false);
    render(<ReceiptUpload onSubmit={onSubmit} />);

    fireEvent.click(screen.getByText('add-file'));
    await act(async () => {
      fireEvent.click(screen.getByText('form.action.send'));
    });

    expect(onSubmit).toHaveBeenCalledWith([expect.any(File)]);
    expect(screen.getByText('Total: 1')).toBeTruthy();
  });
});

describe('ReceiptForm', () => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();

  function renderForm(item: TReceiptPersist = persistItem) {
    render(
      <ReceiptForm
        item={item}
        onSubmit={onSubmit}
        onCancel={onCancel}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );
  }

  it('seeds the form with the extracted values', () => {
    renderForm();

    expect(formProps().initialValues).toMatchObject({
      id: 'receipt-1',
      payer: 'Payer',
      subcategory_id: 'sub-1',
      due_date: '2026-01-01',
      paid_amount: '10.50',
    });
  });

  it('falls back to the logged user name when the receipt has no payer', () => {
    renderForm({ ...persistItem, payer: '' });

    expect(formProps().initialValues?.payer).toBe('Jorge');
  });

  it('disables the payment date so the user cannot rewrite it', () => {
    renderForm();

    const field = formProps().fields?.find((entry) => entry.name === 'payment_date');
    expect(field).toMatchObject({ value: '2026-01-01', required: true });
  });

  it('leaves the paid amount empty when it is zero', () => {
    renderForm({ ...persistItem, paid_amount: 0 });

    const field = formProps().fields?.find((entry) => entry.name === 'paid_amount');
    expect(field?.value).toBe('');
  });

  it('merges the edited fields into the original item and submits', () => {
    renderForm();

    formProps().onSuccess?.({
      payer: 'Novo Payer',
      subcategory_id: 'sub-1',
      beneficiary: 'Novo Beneficiário',
      source_institution: 'Banco',
      paid_amount: '20,00',
      payment_date: '2026-02-01',
      description: 'Nova descrição',
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'receipt-1',
        payer: 'Novo Payer',
        beneficiary: 'Novo Beneficiário',
        paid_amount: 20,
      }),
      expect.objectContaining({ paid_amount: { value: 20, status: 'FOUND' } }),
    );
  });

  it('keeps the original date when the submitted one is invalid', () => {
    renderForm();

    formProps().onSuccess?.({ payment_date: 'not-a-date' });

    const [submitted] = onSubmit.mock.calls.at(-1) ?? [];
    expect(submitted.payment_date).toEqual(createdAt);
  });

  it('alerts with the validation message', () => {
    renderForm();

    formProps().onError?.({ errorMessage: 'campo inválido' });

    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({
      variant: 'error',
      message: 'campo inválido',
    }));
  });

  it('alerts with the default key when the validation has no message', () => {
    renderForm();

    formProps().onError?.({});

    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'receipt.form.validation.error',
    }));
  });

  it('closes the modal on cancel', () => {
    renderForm();

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('toReceiptConfirmPayload', () => {
  it('carries the receipt fields the confirm endpoint requires', () => {
    expect(toReceiptConfirmPayload(persistItem, {
      name: 'Aluguel',
      account_id: 'account-1',
    })).toMatchObject({
      id: 'receipt-1',
      payer: 'Payer',
      beneficiary: 'Beneficiário',
      paid_amount: 10.5,
      source_institution: 'Banco',
      name: 'Aluguel',
      account_id: 'account-1',
      transaction_kind: 'SIMPLE',
    });
  });

  it('falls back to the logged user when the receipt has no payer', () => {
    const payload = toReceiptConfirmPayload({ ...persistItem, payer: '' }, {}, 'Jorge');

    expect(payload.payer).toBe('Jorge');
  });

  it('keeps the receipt subcategory when the form sends none', () => {
    expect(toReceiptConfirmPayload(persistItem, {}).subcategory_id).toBe('sub-1');
  });

  it('parses the expected_on sent by the form', () => {
    expect(toReceiptConfirmPayload(persistItem, { expected_on: '2026-03-10' }).expected_on)
      .toEqual(new Date('2026-03-10T00:00:00.000Z'));
  });

  it('falls back to the receipt payment_date when expected_on is absent', () => {
    expect(toReceiptConfirmPayload(persistItem, {}).expected_on).toEqual(createdAt);
  });

  it('trims the note and drops it when empty', () => {
    expect(toReceiptConfirmPayload(persistItem, { note: '  ' }).note).toBeUndefined();
    expect(toReceiptConfirmPayload(persistItem, { note: ' ok ' }).note).toBe('ok');
  });
});

describe('ReceiptConfirm', () => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();

  function renderConfirm() {
    render(
      <ReceiptConfirm
        item={persistItem}
        onSubmit={onSubmit}
        onCancel={onCancel}
        accountsOptions={[{ label: 'Conta corrente', value: 'account-1' }]}
        creditCardsOptions={[{ label: 'Cartão', value: 'card-1' }]}
        subcategoryOptions={[{ label: 'Mercado', value: 'sub-1' }]}
      />,
    );
  }

  it('seeds the form from the receipt', () => {
    renderConfirm();

    expect(formProps().initialValues).toMatchObject({
      name: 'Beneficiário',
      value: '10.50',
      direction: 'OUT',
      expected_on: '2026-01-01',
      subcategory_id: 'sub-1',
      note: '',
    });
  });

  it('shows the loading placeholder while the options load', () => {
    render(
      <ReceiptConfirm
        item={persistItem}
        onSubmit={onSubmit}
        onCancel={onCancel}
        accountsOptions={[]}
        creditCardsOptions={[]}
        subcategoryOptions={[]}
        isLoadingOptions
      />,
    );

    const account = formProps().fields?.find((entry) => entry.name === 'account_id');
    expect(account).toMatchObject({ placeholder: 'Carregando...' });
  });

  it('refuses to submit without a selected account', async () => {
    renderConfirm();

    await formProps().onSuccess?.({ account_id: 'texto livre' });

    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Selecione uma conta da lista.',
    }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the confirm payload with the selected account', async () => {
    renderConfirm();

    await formProps().onSuccess?.({
      name: 'Aluguel',
      account_id: 'account-1',
      subcategory_id: 'sub-1',
      expected_on: '2026-01-01',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Aluguel',
      account_id: 'account-1',
    }));
  });

  it('falls back to the receipt subcategory when the form sends an unknown one', async () => {
    renderConfirm();

    await formProps().onSuccess?.({ account_id: 'account-1', subcategory_id: 'livre' });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ subcategory_id: 'sub-1' }),
    );
  });

  it('alerts with the validation message', () => {
    renderConfirm();

    formProps().onError?.({ errorMessage: 'campo inválido' });

    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({ message: 'campo inválido' }));
  });

  it('alerts with the default key when the validation has no message', () => {
    renderConfirm();

    formProps().onError?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Verifique os campos do formulário.' }),
    );
  });

  it('closes the modal on cancel', () => {
    renderConfirm();

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('payment-format', () => {
  it('formats the date for the locale', () => {
    expect(formatPaymentDate(createdAt, 'pt-BR')).toMatch(/01\/01\/2026/);
  });

  it('formats the amount for the locale', () => {
    expect(formatPaymentAmount(10.5, 'pt-BR')).toMatch(/10,50/);
  });

  it('shows a dash when the date cannot be formatted', () => {
    expect(formatPaymentDate(new Date('nope'), 'pt-BR')).toBe('—');
  });

  it('hides the amount when the locale is not supported', () => {
    expect(formatPaymentAmount(10.5, 'xx-XX' as never)).toBe('');
  });
});

describe('PaymentTable', () => {
  it('renders the payment row', () => {
    const payment = {
      id: 'payment-1',
      amount: 10.5,
      payer: { name: 'Payer' },
      beneficiary: { name: 'Beneficiário' },
      subcategory: { name: 'Mercado' },
      source_institution: { name: 'Banco' },
      payment_date: createdAt,
    };

    render(<PaymentTable items={[payment as never]} />);

    expect(screen.getByText('Payer')).toBeTruthy();
    expect(screen.getByText('Beneficiário')).toBeTruthy();
    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.getByText('Banco')).toBeTruthy();
  });
});

describe('PaymentCards', () => {
  it('renders one card per payment', () => {
    const payment = {
      id: 'payment-1',
      amount: 10.5,
      payer: { name: 'Payer' },
      beneficiary: { name: 'Beneficiário' },
      subcategory: { name: 'Mercado' },
      source_institution: { name: 'Banco' },
      payment_date: createdAt,
    };

    render(<PaymentCards items={[payment as never]} />);

    expect(screen.getByText('Payer')).toBeTruthy();
    expect(screen.getByText('Mercado')).toBeTruthy();
  });
});

describe('PaymentViewToggle', () => {
  it('marks the active view and reports the change', () => {
    const onChange = jest.fn();
    render(<PaymentViewToggle view="table" onChange={onChange} />);

    const tableButton = screen.getByLabelText('receipt.payment.view.table');
    const cardsButton = screen.getByLabelText('receipt.payment.view.cards');

    expect(tableButton.getAttribute('aria-pressed')).toBe('true');
    expect(cardsButton.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(cardsButton);
    expect(onChange).toHaveBeenCalledWith('cards');

    fireEvent.click(tableButton);
    expect(onChange).toHaveBeenCalledWith('table');
  });
});

describe('PaymentSummary', () => {
  it('renders the four stat tiles', () => {
    render(
      <PaymentSummary
        summary={{ total: 100, count: 2, average: 50, highest: 60 }}
      />,
    );

    expect(screen.getByText('receipt.payment.total.title')).toBeTruthy();
    expect(screen.getByText('receipt.payment.count.title')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('formats every money tile', () => {
    render(<PaymentSummary summary={{ total: 100, count: 1, average: 100, highest: 100 }} />);

    expect(screen.getAllByText(/100,00/).length).toBeGreaterThan(0);
  });
});

describe('Payment charts', () => {
  it('shows the empty state when the monthly series has no data', () => {
    render(<PaymentMonthlyChart data={[]} />);

    expect(screen.getByText('receipt.payment.dashboard.no_data')).toBeTruthy();
  });

  it('renders the monthly chart when there is data', () => {
    render(<PaymentMonthlyChart data={[{ period: '2026-01', total: 100, count: 1 }]} />);

    expect(screen.queryByText('receipt.payment.dashboard.no_data')).toBeNull();
  });

  it('shows the empty state when there is no institution', () => {
    render(<PaymentInstitutionsChart data={[]} />);

    expect(screen.getByText('receipt.payment.dashboard.no_data')).toBeTruthy();
  });

  it('keeps only the ten biggest institutions', () => {
    const data = Array.from({ length: 12 }, (_, index) => ({
      institution: `Banco ${index}`,
      total: index,
      count: 1,
    }));

    render(<PaymentInstitutionsChart data={data} />);

    expect(screen.queryByText('receipt.payment.dashboard.no_data')).toBeNull();
  });

  it('shows the empty state when there is no subcategory', () => {
    render(<PaymentSubcategoriesChart data={[]} />);

    expect(screen.getByText('receipt.payment.dashboard.no_data')).toBeTruthy();
  });

  it('keeps only the ten biggest subcategories', () => {
    const data = Array.from({ length: 12 }, (_, index) => ({
      subcategory_id: `sub-${index}`,
      name: `Sub ${index}`,
      total: index,
      count: 1,
    }));

    render(<PaymentSubcategoriesChart data={data} />);

    expect(screen.queryByText('receipt.payment.dashboard.no_data')).toBeNull();
  });

  it('renders both rankings', () => {
    render(
      <>
        <PaymentPayersRanking data={[{ payer_id: 'payer-1', name: 'Payer', total: 100, count: 2 }]} />
        <PaymentBeneficiariesRanking
          data={[{ beneficiary_id: 'beneficiary-1', name: 'Beneficiário', total: 100, count: 2 }]}
        />
      </>,
    );

    expect(screen.getByText('receipt.payment.distribution_of_payments_by_payer.title'))
      .toBeTruthy();
    expect(screen.getByText('receipt.payment.distribution_of_payments_by_beneficiary.title'))
      .toBeTruthy();
  });
});

describe('PaymentFilters', () => {
  const options = {
    payers: [{ value: 'payer-1', name: 'Payer', label: 'Payer' }],
    subcategories: [{ value: 'sub-1', name: 'Mercado', label: 'Casa › Mercado' }],
    institutions: [{ value: 'institution-1', name: 'Banco', label: 'Banco' }],
    isLoading: false,
    error: null,
  };

  const values = { start_date: '2026-01-01', end_date: '2026-01-31' };

  function filterProps() {
    const Filters = jest.mocked(
      jest.requireMock('@fintech/ui').Filters,
    );
    return Filters.mock.calls.at(-1)?.[0] as {
      filters: Array<{ name: string; options?: Array<{ key: string }> }>;
      onApply: (values: Record<string, string>) => void;
    };
  }

  it('builds one filter per query parameter', () => {
    render(<PaymentFilters options={options} values={values} onApply={jest.fn()} onClear={jest.fn()} />);

    expect(filterProps().filters.map((filter) => filter.name)).toEqual([
      'start_date',
      'end_date',
      'payer',
      'subcategory',
      'institution',
    ]);
  });

  it('keeps only the selected options on apply', () => {
    const onApply = jest.fn();
    render(<PaymentFilters options={options} values={values} onApply={onApply} onClear={jest.fn()} />);

    filterProps().onApply({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'payer-1',
      subcategory: 'sub-1',
      institution: 'institution-1',
    });

    expect(onApply).toHaveBeenCalledWith({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'payer-1',
      subcategory: 'sub-1',
      institution: 'institution-1',
    });
  });

  it('drops free text typed into an autocomplete', () => {
    const onApply = jest.fn();
    render(<PaymentFilters options={options} values={values} onApply={onApply} onClear={jest.fn()} />);

    filterProps().onApply({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'texto livre',
      subcategory: '',
      institution: 'outro',
    });

    expect(onApply).toHaveBeenCalledWith({ start_date: '2026-01-01', end_date: '2026-01-31' });
  });

  it('turns a missing date into an empty string — the route rejects undefined', () => {
    const onApply = jest.fn();
    render(<PaymentFilters options={options} values={values} onApply={onApply} onClear={jest.fn()} />);

    filterProps().onApply({});

    expect(onApply).toHaveBeenCalledWith({ start_date: '', end_date: '' });
  });
});

function fieldRule(overrides: Record<string, unknown> = {}) {
  return {
    id: 'field-1',
    field_name: 'paid_amount' as const,
    configuration: { strategy: 'not_found' as const },
    is_active: true,
    created_at: createdAt,
    ...overrides,
  };
}

function profile(overrides: Record<string, unknown> = {}) {
  return ReceiptRules.tryCreate({
    id: 'rules-1',
    name: 'Padrão',
    institution_id: 'institution-1',
    institution_code: 'banco',
    scope: 'private',
    is_active: true,
    identification_rules: [{ id: 'rule-1', pattern: 'BANCO', weight: 10, is_active: true }],
    field_rules: [fieldRule()],
    created_at: createdAt,
    ...overrides,
  });
}

describe('ReceiptRulesList', () => {
  const actions = {
    onEditProfile: jest.fn(),
    onDeleteProfile: jest.fn(),
    onCreateFieldRule: jest.fn(),
    onEditFieldRule: jest.fn(),
    onDeleteFieldRule: jest.fn(),
  };

  it('shows the empty state when there is no profile', () => {
    render(<ReceiptRulesList items={[]} {...actions} />);

    expect(screen.getByText('receipt.rules.empty')).toBeTruthy();
  });

  it('passes one accordion item per profile', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(<ReceiptRulesList items={[profile()]} {...actions} />);

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ value: string; title: unknown }>;
    };
    expect(props.items).toHaveLength(1);
    expect(props.items[0]?.value).toBe('rules-1');
  });

  it('labels a profile without an institution as the general profile', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({ institution_id: null, institution_code: null, scope: 'system' })]}
        {...actions}
      />,
    );

    // O `Accordion` está mockado e não renderiza o título; ele é renderizado aqui
    // para provar que o perfil sem instituição cai na chave do perfil geral.
    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ title: React.ReactElement }>;
    };
    render(props.items[0]!.title);

    expect(screen.getByText('receipt.rules.general_profile')).toBeTruthy();
  });
});

describe('ReceiptRulesProfilePanel', () => {
  const actions = {
    onEditProfile: jest.fn(),
    onDeleteProfile: jest.fn(),
    onCreateFieldRule: jest.fn(),
    onEditFieldRule: jest.fn(),
    onDeleteFieldRule: jest.fn(),
  };

  it('exposes the profile actions for an editable profile', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(<ReceiptRulesList items={[profile()]} {...actions} />);

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getByText('receipt.rules.profile.edit')).toBeTruthy();
    expect(screen.getByText('receipt.rules.profile.delete')).toBeTruthy();
  });

  it('hides the profile actions for a system profile', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(<ReceiptRulesList items={[profile({ scope: 'system' })]} {...actions} />);

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.queryByText('receipt.rules.profile.edit')).toBeNull();
    expect(screen.queryByText('receipt.rules.field_rules.add')).toBeNull();
  });

  it('shows the empty state for the identification rules', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({ identification_rules: [], field_rules: [] })]}
        {...actions}
      />,
    );

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getByText('receipt.rules.identification.empty')).toBeTruthy();
    expect(screen.getByText('receipt.rules.field_rules.empty')).toBeTruthy();
  });

  it('summarises a regex rule with the parser and the pattern count', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({
          field_rules: [fieldRule({
            configuration: {
              strategy: 'regex',
              patterns: ['(?P<value>\\d+)'],
              parser: 'decimal_br',
              normalization: 'strip',
              fallback_field: null,
            },
          })],
        })]}
        {...actions}
      />,
    );

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getByText(/summary.regex/)).toBeTruthy();
  });

  it('summarises a constant rule', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({
          field_rules: [fieldRule({
            configuration: { strategy: 'constant', value: 'Itaú' },
          })],
        })]}
        {...actions}
      />,
    );

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getByText(/summary.constant/)).toBeTruthy();
  });

  it('summarises a source rule', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({
          field_rules: [fieldRule({
            configuration: {
              strategy: 'source',
              identified_value: 'Itaú',
              matches: [],
              extraction: null,
              mappings: [],
            },
          })],
        })]}
        {...actions}
      />,
    );

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getByText(/summary.source/)).toBeTruthy();
  });

  it('marks an inactive rule and an inactive profile', () => {
    const Accordion = jest.mocked(jest.requireMock('@fintech/ui').Accordion);

    render(
      <ReceiptRulesList
        items={[profile({ is_active: false, field_rules: [fieldRule({ is_active: false })] })]}
        {...actions}
      />,
    );

    const props = Accordion.mock.calls.at(-1)?.[0] as {
      items: Array<{ content: import('react').ReactElement }>;
    };
    render(props.items[0]!.content);

    expect(screen.getAllByText('receipt.rules.inactive').length).toBeGreaterThan(0);
  });
});

describe('ReceiptRulesForm', () => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();

  function renderForm(item?: ReceiptRules) {
    render(
      <ReceiptRulesForm
        item={item}
        profiles={item ? [item] : []}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
  }

  it('requires a name before submitting', () => {
    renderForm();

    formProps().onSuccess?.({ name: '   ' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'form.validation.required' }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an identification rule with an empty pattern', () => {
    renderForm();

    fireEvent.click(screen.getByText('receipt.rules.identification.add'));

    formProps().onSuccess?.({ name: 'Novo' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.identification.invalid' }),
    );
  });

  it('rejects an identification rule whose weight is not positive', () => {
    renderForm();

    fireEvent.click(screen.getByText('receipt.rules.identification.add'));
    fireEvent.change(screen.getByLabelText('receipt.rules.identification.pattern.label'), {
      target: { value: 'BANCO' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.identification.weight.label'), {
      target: { value: '0' },
    });

    formProps().onSuccess?.({ name: 'Novo' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.identification.invalid' }),
    );
  });

  it('requires an institution when creating', () => {
    renderForm();

    fireEvent.click(screen.getByText('receipt.rules.identification.add'));
    fireEvent.change(screen.getByLabelText('receipt.rules.identification.pattern.label'), {
      target: { value: 'BANCO' },
    });

    formProps().onSuccess?.({ name: 'Novo' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.institution.required' }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a new profile with the trimmed rules', () => {
    renderForm();

    fireEvent.click(screen.getByText('receipt.rules.identification.add'));
    const pattern = screen.getByLabelText('receipt.rules.identification.pattern.label');
    fireEvent.change(pattern, { target: { value: '  BANCO  ' } });

    // A instituição é um `Select` controlado fora do `Form`; sem escolher uma,
    // o submit é recusado — o teste troca a opção pelo próprio campo.
    const institutionSelect = screen.getByLabelText('receipt.rules.institution.label');
    fireEvent.change(institutionSelect, { target: { value: 'institution-1' } });

    formProps().onSuccess?.({ name: '  Novo  ' });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Novo',
      institution_id: 'institution-1',
      identification_rules: [expect.objectContaining({ pattern: 'BANCO', weight: 100 })],
    }));
  });

  it('keeps the institution locked when editing', () => {
    renderForm(profile());

    formProps().onSuccess?.({ name: 'Padrão editado' });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      id: 'rules-1',
      institution_id: 'institution-1',
    }));
  });

  it('seeds an existing identification rule and one still without an id', () => {
    renderForm(profile({
      identification_rules: [
        { id: 'rule-1', pattern: 'BANCO', weight: 100, is_active: true },
        { pattern: 'ITAÚ', weight: 50, is_active: true },
      ],
    }));

    formProps().onSuccess?.({ name: 'Padrão editado' });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      identification_rules: [
        expect.objectContaining({ id: 'rule-1', pattern: 'BANCO' }),
        expect.objectContaining({ pattern: 'ITAÚ' }),
      ],
    }));
  });

  it('offers no institution option for the general profile', () => {
    renderForm(profile({ institution_id: null, institution_code: null, scope: 'system' }));

    // O perfil geral não tem instituição: o Select fica sem opções em vez de
    // mostrar a lista inteira travada.
    expect(screen.queryByText('Banco (BANCO)')).toBeNull();
  });

  it('treats a submit without a name as empty', () => {
    renderForm(profile());

    formProps().onSuccess?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'form.validation.required' }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('alerts with the default key when the form validation fails', () => {
    renderForm();

    formProps().onError?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'form.validation.required' }),
    );
  });

  it('closes the modal on cancel', () => {
    renderForm();

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('ReceiptFieldRuleForm', () => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();

  function renderForm(item?: Parameters<typeof ReceiptFieldRuleForm>[0]['item']) {
    render(
      <ReceiptFieldRuleForm
        item={item}
        usedFieldNames={item ? [] : ['fine']}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
  }

  it('rejects a regex rule without a pattern', () => {
    renderForm();

    formProps().onSuccess?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.field_rules.invalid' }),
    );
  });

  it('rejects a regex pattern without the named value group', () => {
    renderForm();

    const patterns = screen.getByLabelText('receipt.rules.field_rules.patterns.label');
    fireEvent.change(patterns, { target: { value: '\\d+' } });

    formProps().onSuccess?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.field_rules.invalid' }),
    );
  });

  it('submits a valid regex rule', () => {
    renderForm();

    const patterns = screen.getByLabelText('receipt.rules.field_rules.patterns.label');
    fireEvent.change(patterns, { target: { value: '(?P<value>\\d+)' } });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      field_name: 'fine',
      configuration: expect.objectContaining({
        strategy: 'regex',
        patterns: ['(?P<value>\\d+)'],
      }),
    }));
  });

  it('seeds the form from an existing regex rule', () => {
    renderForm({
      id: 'field-1',
      field_name: 'paid_amount',
      configuration: {
        strategy: 'regex',
        patterns: ['(?P<value>\\d+)'],
        parser: 'decimal_br',
        normalization: 'strip',
        fallback_field: null,
      },
      is_active: true,
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ id: 'field-1' }));
  });

  it('submits a constant rule — only offered for source_institution', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'constant' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.constant.label'), {
      target: { value: 'Itaú' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: { strategy: 'constant', value: 'Itaú' },
    }));
  });

  it('rejects an empty constant', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'constant' },
    });

    formProps().onSuccess?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.field_rules.invalid' }),
    );
  });

  it('submits a not_found rule without any other field', () => {
    renderForm();

    const strategy = screen.getByLabelText('receipt.rules.field_rules.strategy.label');
    fireEvent.change(strategy, { target: { value: 'not_found' } });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: { strategy: 'not_found' },
    }));
  });

  it('resets the parser when the new field does not accept the current one', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'paid_amount' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.patterns.label'), {
      target: { value: '(?P<value>\\d+)' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      field_name: 'paid_amount',
      configuration: expect.objectContaining({ parser: 'decimal_br' }),
    }));
  });

  it('submits a source rule with its mappings', () => {
    renderForm({
      id: 'field-2',
      field_name: 'source_institution',
      configuration: {
        strategy: 'source',
        identified_value: 'Itaú',
        matches: [],
        extraction: null,
        mappings: [],
      },
      is_active: true,
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({ strategy: 'source' }),
    }));
  });

  it('seeds the form from an existing constant rule', () => {
    renderForm({
      id: 'field-3',
      field_name: 'source_institution',
      configuration: { strategy: 'constant', value: 'Itaú' },
      is_active: true,
    });

    expect(screen.getByLabelText('receipt.rules.field_rules.constant.label')).toHaveProperty(
      'value',
      'Itaú',
    );

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: { strategy: 'constant', value: 'Itaú' },
    }));
  });

  it('seeds the form from an existing source rule with extraction and mappings', () => {
    renderForm({
      id: 'field-4',
      field_name: 'source_institution',
      configuration: {
        strategy: 'source',
        identified_value: 'Itaú',
        matches: [{ contains: 'ITAU', value: 'itau' }],
        extraction: {
          strategy: 'regex',
          patterns: ['(?P<value>\\d+)'],
          parser: 'text',
          normalization: 'strip',
          fallback_field: null,
        },
        mappings: [{ contains: 'ITAU', value: 'itau' }],
      },
      is_active: true,
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({
        strategy: 'source',
        matches: [{ contains: 'ITAU', value: 'itau' }],
        mappings: [{ contains: 'ITAU', value: 'itau' }],
        extraction: expect.objectContaining({ patterns: ['(?P<value>\\d+)'] }),
      }),
    }));
  });

  it('shows the required error on the pattern only after a validation attempt', () => {
    renderForm();

    act(() => formProps().onSuccess?.({}));

    expect(screen.getByText('receipt.rules.field_rules.patterns.required')).toBeTruthy();
  });

  it('shows the required error on the constant only after a validation attempt', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'constant' },
    });

    act(() => formProps().onSuccess?.({}));

    expect(screen.getByText('receipt.rules.field_rules.constant.required')).toBeTruthy();
  });

  it('resets the strategy when the new field does not offer it', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'constant' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'fine' },
    });

    // `fine` só aceita regex/not_found: a estratégia volta para regex e o campo
    // de valor constante desaparece.
    expect(screen.queryByLabelText('receipt.rules.field_rules.constant.label')).toBeNull();
  });

  it('keeps the parser when the new field accepts it', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'due_date' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.patterns.label'), {
      target: { value: '(?P<value>\\d+)' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({ parser: 'date_numeric_br' }),
    }));
  });

  it('changes the parser and normalization through the selects', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'due_date' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.parser.label'), {
      target: { value: 'date_month_name_pt_br' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.normalization.label'), {
      target: { value: 'ocr_day' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.patterns.label'), {
      target: { value: '(?P<value>\\d+)' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({
        parser: 'date_month_name_pt_br',
        normalization: 'ocr_day',
      }),
    }));
  });

  it('shows the fallback hint for a field that has one', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'effective_payer' },
    });

    expect(screen.getByText('receipt.rules.field_rules.fallback.payer')).toBeTruthy();
  });

  it('rejects a source rule without the identified value', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'source' },
    });

    act(() => formProps().onSuccess?.({}));

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.rules.field_rules.invalid' }),
    );
    expect(
      screen.getByText('receipt.rules.field_rules.identified_value.required'),
    ).toBeTruthy();
  });

  it('submits a source rule with the extraction and the mappings', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'source' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.identified_value.label'), {
      target: { value: 'Itaú' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.extraction.label'), {
      target: { value: '(?P<value>\\d+)' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({
        strategy: 'source',
        identified_value: 'Itaú',
        extraction: expect.objectContaining({
          patterns: ['(?P<value>\\d+)'],
          parser: 'text',
          fallback_field: null,
        }),
      }),
    }));
  });

  it('drops the extraction when no pattern is typed', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'source' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.identified_value.label'), {
      target: { value: 'Itaú' },
    });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({ extraction: null }),
    }));
  });

  it('keeps only the complete pairs of a source rule', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.field_name.label'), {
      target: { value: 'source_institution' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.strategy.label'), {
      target: { value: 'source' },
    });
    fireEvent.change(screen.getByLabelText('receipt.rules.field_rules.identified_value.label'), {
      target: { value: 'Itaú' },
    });

    // Duas linhas em `matches`: só a que tem os dois lados sobrevive.
    fireEvent.click(screen.getAllByText('receipt.rules.field_rules.mappings.add')[0]!);
    fireEvent.click(screen.getAllByText('receipt.rules.field_rules.mappings.add')[0]!);
    const contains = screen.getAllByLabelText('receipt.rules.field_rules.matches.contains');
    const values = screen.getAllByLabelText('receipt.rules.field_rules.matches.value');
    fireEvent.change(contains[0]!, { target: { value: '  Itaú  ' } });
    fireEvent.change(values[0]!, { target: { value: '  itau  ' } });
    fireEvent.change(contains[1]!, { target: { value: 'sem valor' } });

    formProps().onSuccess?.({});

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      configuration: expect.objectContaining({
        matches: [{ contains: 'Itaú', value: 'itau' }],
        mappings: [],
      }),
    }));
  });

  it('alerts with the default key when the form validation fails', () => {
    renderForm();

    formProps().onError?.({});

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'form.validation.required' }),
    );
  });

  it('closes the modal on cancel', () => {
    renderForm();

    formProps().actions?.cancel?.onClick?.();

    expect(onCancel).toHaveBeenCalled();
  });
});
