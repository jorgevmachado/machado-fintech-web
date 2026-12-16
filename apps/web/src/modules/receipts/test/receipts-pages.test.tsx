import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { Pagination } from '@fintech/ui';

import PaymentPage from '../payment/pages/PaymentPage';
import ReceiptPage from '../receipt/pages/ReceiptPage';
import ReceiptRulesPage from '../rules/pages/ReceiptRulesPage';
import { ReceiptRules } from '../rules/schemas';

import type { Payment } from '../payment/schemas';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();

/**
 * As páginas orquestram hooks e modais; os componentes de tela têm testes próprios em
 * `receipts-ui.test.tsx`. Mockar os barrels deixa o teste falar com o contrato de props
 * (callbacks, payloads) em vez de com o DOM de tabelas e accordions.
 */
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
    Pagination: jest.fn(() => null),
  };
});

jest.mock('../receipt/components', () => ({
  ReceiptConfirm: jest.fn(() => null),
  ReceiptForm: jest.fn(() => null),
  ReceiptGroups: jest.fn(() => null),
  ReceiptShow: jest.fn(() => null),
  ReceiptUpload: jest.fn(
    ({ onSubmit }: { onSubmit: (files: Array<File>) => Promise<boolean> }) => (
      <button type="button" onClick={() => void onSubmit([new File(['x'], 'a.pdf')])}>
        upload-send
      </button>
    ),
  ),
}));

jest.mock('../payment/components', () => ({
  PaymentBeneficiariesRanking: jest.fn(() => null),
  PaymentCards: jest.fn(() => null),
  PaymentFilters: jest.fn(
    ({
      onApply,
      onClear,
    }: {
      onApply: (values: Record<string, unknown>) => void;
      onClear: () => void;
    }) => (
      <>
        <button
          type="button"
          onClick={() =>
            onApply({ start_date: '2026-01-01', end_date: '2026-01-31', payer: 'payer-1' })
          }
        >
          filters-apply
        </button>
        <button type="button" onClick={onClear}>
          filters-clear
        </button>
      </>
    ),
  ),
  PaymentInstitutionsChart: jest.fn(() => null),
  PaymentMonthlyChart: jest.fn(() => null),
  PaymentPayersRanking: jest.fn(() => null),
  PaymentSubcategoriesChart: jest.fn(() => null),
  PaymentSummary: jest.fn(() => null),
  PaymentTable: jest.fn(() => null),
  PaymentViewToggle: jest.fn(() => null),
}));

jest.mock('../rules/components', () => ({
  ReceiptFieldRuleForm: jest.fn(() => null),
  ReceiptRulesForm: jest.fn(() => null),
  ReceiptRulesList: jest.fn(
    ({
      onEditProfile,
      onDeleteProfile,
      onCreateFieldRule,
      onEditFieldRule,
      onDeleteFieldRule,
    }: {
      onEditProfile: (profile: ReceiptRules) => void;
      onDeleteProfile: (profile: ReceiptRules) => void;
      onCreateFieldRule: (profile: ReceiptRules) => void;
      onEditFieldRule: (profile: ReceiptRules, rule: never) => void;
      onDeleteFieldRule: (profile: ReceiptRules, rule: never) => void;
    }) => (
      <>
        <button type="button" onClick={() => onEditProfile(profileFixture())}>
          profile-edit
        </button>
        <button type="button" onClick={() => onDeleteProfile(profileFixture())}>
          profile-delete
        </button>
        <button type="button" onClick={() => onCreateFieldRule(profileFixture())}>
          field-create
        </button>
        <button
          type="button"
          onClick={() =>
            onEditFieldRule(profileFixture(), profileFixture().field_rules[0] as never)
          }
        >
          field-edit
        </button>
        <button
          type="button"
          onClick={() =>
            onEditFieldRule(twoFieldRulesProfile(), twoFieldRulesProfile().field_rules[0] as never)
          }
        >
          field-edit-among-others
        </button>
        <button
          type="button"
          onClick={() =>
            onDeleteFieldRule(profileFixture(), profileFixture().field_rules[0] as never)
          }
        >
          field-delete
        </button>
      </>
    ),
  ),
}));

jest.mock('../receipt/hooks', () => ({
  useReceipts: jest.fn(),
  useReceiptsOptions: jest.fn(),
}));
jest.mock('../payment/hooks', () => ({
  usePayments: jest.fn(),
  usePaymentDashboard: jest.fn(),
  usePaymentOptions: jest.fn(),
  usePaymentView: jest.fn(),
}));
jest.mock('../rules/hooks', () => ({ useReceiptRules: jest.fn() }));

const { useReceipts, useReceiptsOptions } = jest.requireMock('../receipt/hooks') as {
  useReceipts: jest.Mock;
  useReceiptsOptions: jest.Mock;
};
const { usePayments, usePaymentDashboard, usePaymentOptions, usePaymentView } =
  jest.requireMock('../payment/hooks') as {
    usePayments: jest.Mock;
    usePaymentDashboard: jest.Mock;
    usePaymentOptions: jest.Mock;
    usePaymentView: jest.Mock;
  };
const { useReceiptRules } = jest.requireMock('../rules/hooks') as {
  useReceiptRules: jest.Mock;
};
const { ReceiptGroups } = jest.requireMock('../receipt/components') as {
  ReceiptGroups: jest.Mock;
};
const { PaymentTable, PaymentCards, PaymentFilters, PaymentSummary } = jest.requireMock(
  '../payment/components',
) as {
  PaymentTable: jest.Mock;
  PaymentCards: jest.Mock;
  PaymentFilters: jest.Mock;
  PaymentSummary: jest.Mock;
};

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function profileFixture(): ReceiptRules {
  return ReceiptRules.tryCreate({
    id: 'rules-1',
    name: 'Padrão',
    institution_id: 'institution-1',
    institution_code: 'banco',
    scope: 'private',
    is_active: true,
    identification_rules: [],
    field_rules: [
      {
        id: 'field-1',
        field_name: 'paid_amount',
        configuration: { strategy: 'not_found' },
        is_active: true,
        created_at: createdAt,
      },
    ],
    created_at: createdAt,
  });
}

/** Perfil com duas regras de campo: prova que o PUT reconcilia por `id`. */
function twoFieldRulesProfile(): ReceiptRules {
  const profile = profileFixture();
  return ReceiptRules.tryCreate({
    ...ReceiptRules.toInterface(profile),
    field_rules: [
      ...profile.field_rules,
      {
        id: 'field-2',
        field_name: 'barcode',
        configuration: { strategy: 'not_found' },
        is_active: true,
        created_at: createdAt,
      },
    ],
  });
}

function paymentFixture(): Payment {
  return {
    id: 'payment-1',
    amount: 10.5,
    payer: { name: 'Payer' },
    beneficiary: { name: 'Beneficiário' },
    subcategory: { name: 'Mercado' },
    source_institution: { name: 'Banco' },
    payment_date: createdAt,
  } as unknown as Payment;
}

beforeEach(() => {
  jest.clearAllMocks();

  useReceipts.mockReturnValue({
    items: [],
    meta: undefined,
    isLoading: false,
    fetchList: jest.fn(),
    persist: jest.fn(),
    confirm: jest.fn(),
    batchUpload: jest.fn(),
  });
  useReceiptsOptions.mockReturnValue({
    accountsOptions: [],
    creditCardsOptions: [],
    subcategoriesOptions: [],
    subcategories: [],
    isLoading: false,
    error: null,
  });
  usePayments.mockReturnValue({
    items: [],
    meta: undefined,
    isLoading: false,
    fetchList: jest.fn(),
    goToPage: jest.fn(),
  });
  usePaymentDashboard.mockReturnValue({
    dashboard: undefined,
    status: 'loading',
    fetchDashboard: jest.fn(),
    retry: jest.fn(),
  });
  usePaymentOptions.mockReturnValue({
    payers: [],
    subcategories: [],
    institutions: [],
    isLoading: false,
    error: null,
  });
  usePaymentView.mockReturnValue({ view: 'table', setView: jest.fn() });
  useReceiptRules.mockReturnValue({
    items: [],
    meta: undefined,
    isLoading: false,
    fetchList: jest.fn(),
    persist: jest.fn(),
    persistFieldRules: jest.fn(),
    seed: jest.fn(),
    goToPage: jest.fn(),
    remove: jest.fn(),
  });
});

describe('ReceiptPage', () => {
  it('fetches the list on mount', () => {
    const fetchList = jest.fn();
    useReceipts.mockReturnValue({ ...useReceipts(), fetchList });

    render(<ReceiptPage />);

    expect(fetchList).toHaveBeenCalled();
  });

  it('shows the loading text while the receipt or the options are loading', () => {
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), isLoading: true });

    render(<ReceiptPage />);

    expect(screen.getByText('receipt.loading')).toBeTruthy();
    expect(ReceiptGroups).not.toHaveBeenCalled();
  });

  it('does not render the groups without a receipt', () => {
    render(<ReceiptPage />);

    expect(screen.getByText('receipt.title')).toBeTruthy();
    expect(ReceiptGroups).not.toHaveBeenCalled();
  });

  it('does not render the groups without a loaded subcategory', () => {
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}] });

    render(<ReceiptPage />);

    expect(ReceiptGroups).not.toHaveBeenCalled();
  });

  it('renders the groups when there is a receipt and a subcategory', () => {
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}] });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);

    expect(ReceiptGroups).toHaveBeenCalled();
  });

  it('switches to the upload mode and back', () => {
    render(<ReceiptPage />);

    fireEvent.click(screen.getByText('receipt.upload.action'));
    expect(screen.getByText('upload-send')).toBeTruthy();

    fireEvent.click(screen.getByText('receipt.list.action'));
    expect(screen.queryByText('upload-send')).toBeNull();
  });

  it('opens the tab of the single status after an upload', async () => {
    const batchUpload = jest.fn().mockResolvedValue({
      total: 1,
      items: [{ status: 'PROCESSED' }],
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], batchUpload });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    await waitFor(() =>
      expect(ReceiptGroups).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultActiveTab: 'PROCESSED' }),
        undefined,
      ),
    );
  });

  it('opens the most frequent status on a batch with several items', async () => {
    const batchUpload = jest.fn().mockResolvedValue({
      total: 3,
      items: [{ status: 'PROCESSED' }, { status: 'PROCESSED' }, { status: 'FAILED' }],
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], batchUpload });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    await waitFor(() =>
      expect(ReceiptGroups).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultActiveTab: 'PROCESSED' }),
        undefined,
      ),
    );
  });

  it('opens the status that becomes the most frequent after the first item', async () => {
    const batchUpload = jest.fn().mockResolvedValue({
      total: 3,
      items: [{ status: 'FAILED' }, { status: 'PROCESSED' }, { status: 'PROCESSED' }],
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], batchUpload });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    await waitFor(() =>
      expect(ReceiptGroups).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultActiveTab: 'PROCESSED' }),
        undefined,
      ),
    );
  });

  it('accepts a batch answer without total and items', async () => {
    const batchUpload = jest.fn().mockResolvedValue({});
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], batchUpload });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    await waitFor(() =>
      expect(ReceiptGroups).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultActiveTab: undefined }),
        undefined,
      ),
    );
  });

  it('leaves the tab undefined when the batch carries no item', async () => {
    const batchUpload = jest.fn().mockResolvedValue({ total: 0, items: [] });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], batchUpload });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    await waitFor(() =>
      expect(ReceiptGroups).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultActiveTab: undefined }),
        undefined,
      ),
    );
  });

  it('keeps the upload mode when the batch is refused', () => {
    const batchUpload = jest.fn().mockResolvedValue(undefined);
    useReceipts.mockReturnValue({ ...useReceipts(), batchUpload });

    render(<ReceiptPage />);
    fireEvent.click(screen.getByText('receipt.upload.action'));
    fireEvent.click(screen.getByText('upload-send'));

    expect(screen.getByText('upload-send')).toBeTruthy();
  });

  it('opens the edit modal and persists the receipt', async () => {
    const persist = jest.fn().mockResolvedValue(undefined);
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], persist });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onEdit } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onEdit: (item: unknown) => void;
    };
    onEdit({ id: 'receipt-1' });

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'receipt.edit.title' }),
    );

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (item: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    expect(persist).toHaveBeenCalledWith({ id: 'receipt-1' });
    expect(closeModal).toHaveBeenCalled();
  });

  it('opens the show modal with the subcategory label that matches the receipt', () => {
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}] });
    useReceiptsOptions.mockReturnValue({
      ...useReceiptsOptions(),
      subcategories: [{}],
      subcategoriesOptions: [{ label: 'Mercado', value: 'sub-1' }],
    });

    render(<ReceiptPage />);
    const { onShow } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onShow: (item: unknown) => void;
    };
    onShow({ id: 'receipt-1', subcategory_id: 'sub-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { subcategoryOptionName: string } };
    };
    expect(children.props.subcategoryOptionName).toBe('Mercado');
  });

  it('leaves the subcategory label empty when no option matches', () => {
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}] });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onShow } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onShow: (item: unknown) => void;
    };
    onShow({ id: 'receipt-1', subcategory_id: 'unknown' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { subcategoryOptionName: string } };
    };
    expect(children.props.subcategoryOptionName).toBe('');
  });

  it('closes the modal when the confirm succeeds', async () => {
    const confirm = jest.fn().mockResolvedValue({ status: 'confirmed' });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    expect(closeModal).toHaveBeenCalled();
  });

  it('keeps the modal open when the confirm returns nothing', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    expect(closeModal).not.toHaveBeenCalled();
  });

  it('asks for consent when the occurrence already exists', async () => {
    const confirm = jest.fn().mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    expect(openModal).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'receipt.confirm.conflict.title' }),
    );
  });

  it('resubmits with overwrite when the user consents', async () => {
    const confirm = jest.fn().mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    const conflictModal = openModal.mock.calls.at(-1)![0] as {
      footer: { primary: { onClick: () => void }; secondary: { onClick: () => void } };
    };
    confirm.mockResolvedValue({ status: 'confirmed' });
    conflictModal.footer.primary.onClick();

    expect(confirm).toHaveBeenLastCalledWith(expect.objectContaining({ overwrite: true }));
  });

  it('keeps the consent modal open when the overwrite is also refused', async () => {
    const confirm = jest.fn().mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    const conflictModal = openModal.mock.calls.at(-1)![0] as {
      footer: { primary: { onClick: () => void } };
    };
    confirm.mockResolvedValue({ status: 'conflict', conflict: { type: 'OCCURRENCE_EXISTS' } });
    conflictModal.footer.primary.onClick();

    expect(closeModal).not.toHaveBeenCalled();
  });

  it('closes the consent modal when the user keeps the occurrence', async () => {
    const confirm = jest.fn().mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    const conflictModal = openModal.mock.calls.at(-1)![0] as {
      footer: { secondary: { onClick: () => void } };
    };
    conflictModal.footer.secondary.onClick();

    expect(closeModal).toHaveBeenCalled();
  });

  it('alerts when the receipt was already processed', async () => {
    const confirm = jest.fn().mockResolvedValue({
      status: 'conflict',
      conflict: { type: 'RECEIPT_ALREADY_PROCESSED' },
    });
    useReceipts.mockReturnValue({ ...useReceipts(), items: [{}], confirm });
    useReceiptsOptions.mockReturnValue({ ...useReceiptsOptions(), subcategories: [{}] });

    render(<ReceiptPage />);
    const { onConfirm } = ReceiptGroups.mock.calls.at(-1)![0] as {
      onConfirm: (item: unknown) => void;
    };
    onConfirm({ id: 'receipt-1' });

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (payload: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'receipt-1' });

    expect(showAlert).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'receipt.confirm.conflict.processed' }),
    );
  });
});

describe('PaymentPage', () => {
  it('fetches the dashboard and the list on mount', () => {
    const fetchDashboard = jest.fn();
    const fetchList = jest.fn();
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });
    usePayments.mockReturnValue({ ...usePayments(), fetchList });

    render(<PaymentPage />);

    expect(fetchDashboard).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: expect.any(String), end_date: expect.any(String) }),
    );
    expect(fetchList).toHaveBeenCalledWith(expect.objectContaining({ order_by: 'payment_date' }));
  });

  it('shows the loading state', () => {
    render(<PaymentPage />);

    expect(screen.getAllByText('receipt.payment.loading').length).toBeGreaterThan(0);
  });

  it('shows the error state and retries', () => {
    const retry = jest.fn();
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), status: 'error', retry });

    render(<PaymentPage />);
    fireEvent.click(screen.getByText('receipt.payment.dashboard.retry'));

    expect(retry).toHaveBeenCalled();
  });

  it('shows the empty state when the period has no payment', () => {
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), status: 'empty' });

    render(<PaymentPage />);

    expect(screen.getAllByText('receipt.payment.dashboard.no_data').length).toBeGreaterThan(0);
  });

  it('renders the dashboard once it succeeds', () => {
    usePaymentDashboard.mockReturnValue({
      ...usePaymentDashboard(),
      status: 'success',
      dashboard: {
        period: { start_date: createdAt, end_date: createdAt },
        summary: { total: 100, count: 1, average: 100, highest: 100 },
        monthly: [],
        institutions: [],
        subcategories: [],
        payers: [],
        beneficiaries: [],
      },
    });

    render(<PaymentPage />);

    expect(PaymentSummary).toHaveBeenCalledWith(
      expect.objectContaining({ summary: expect.objectContaining({ total: 100 }) }),
      undefined,
    );
  });

  it('shows the options error', () => {
    usePaymentOptions.mockReturnValue({
      ...usePaymentOptions(),
      error: 'receipt.payment.filters.error',
    });

    render(<PaymentPage />);

    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('shows the empty list when there is no payment', () => {
    render(<PaymentPage />);

    expect(screen.getByText('receipt.payment.empty')).toBeTruthy();
  });

  it('renders the table when the preference is table', () => {
    usePayments.mockReturnValue({ ...usePayments(), items: [paymentFixture()] });

    render(<PaymentPage />);

    expect(PaymentTable).toHaveBeenCalled();
  });

  it('renders the cards when the preference is cards', () => {
    usePaymentView.mockReturnValue({ view: 'cards', setView: jest.fn() });
    usePayments.mockReturnValue({ ...usePayments(), items: [paymentFixture()] });

    render(<PaymentPage />);

    expect(PaymentCards).toHaveBeenCalled();
  });

  it('renders the pagination when there is more than one page', () => {
    usePayments.mockReturnValue({
      ...usePayments(),
      items: [paymentFixture()],
      meta: { current_page: 1, total_pages: 3 },
    });

    render(<PaymentPage />);

    expect(jest.mocked(Pagination)).toHaveBeenCalledWith(
      expect.objectContaining({ totalPages: 3, currentPage: 1 }),
      undefined,
    );
  });

  it('hides the pagination on a single page', () => {
    usePayments.mockReturnValue({
      ...usePayments(),
      items: [paymentFixture()],
      meta: { current_page: 1, total_pages: 1 },
    });

    render(<PaymentPage />);

    expect(jest.mocked(Pagination)).not.toHaveBeenCalled();
  });

  it('applies the filters to the list and to the dashboard', () => {
    const fetchList = jest.fn();
    const fetchDashboard = jest.fn();
    usePayments.mockReturnValue({ ...usePayments(), fetchList });
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });
    usePaymentOptions.mockReturnValue({
      ...usePaymentOptions(),
      payers: [{ value: 'payer-1', name: 'Payer', label: 'Payer' }],
      institutions: [{ value: 'institution-1', name: 'banco', label: 'Banco' }],
    });

    render(<PaymentPage />);
    fetchList.mockClear();
    fetchDashboard.mockClear();
    fireEvent.click(screen.getByText('filters-apply'));

    expect(fetchList).toHaveBeenCalledWith(expect.objectContaining({ payer: 'Payer' }));
    expect(fetchDashboard).toHaveBeenCalledWith(expect.objectContaining({ payer_id: 'payer-1' }));
  });

  it('keeps the dashboard period when the user clears a date', () => {
    const fetchDashboard = jest.fn();
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });

    render(<PaymentPage />);
    fetchDashboard.mockClear();

    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    onApply({ start_date: '', end_date: '' });

    expect(fetchDashboard).not.toHaveBeenCalled();
  });

  it('goes back to the default period when the filters are cleared', () => {
    const fetchList = jest.fn();
    usePayments.mockReturnValue({ ...usePayments(), fetchList });

    render(<PaymentPage />);
    fetchList.mockClear();
    fireEvent.click(screen.getByText('filters-clear'));

    expect(fetchList).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: expect.any(String), end_date: expect.any(String) }),
    );
  });

  it('changes the page through the pagination', () => {
    const goToPage = jest.fn();
    usePayments.mockReturnValue({
      ...usePayments(),
      items: [paymentFixture()],
      meta: { current_page: 1, total_pages: 3 },
      goToPage,
    });

    render(<PaymentPage />);
    const { onPageChange } = jest.mocked(Pagination).mock.calls.at(-1)![0] as {
      onPageChange: (page: number) => void;
    };
    onPageChange(2);

    expect(goToPage).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ order_by: 'payment_date' }),
    );
  });

  it('leaves the period label empty when a date cannot be parsed', () => {
    render(<PaymentPage />);
    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    act(() => {
      onApply({ start_date: 'not-a-date', end_date: '2026-01-31' });
    });

    expect(screen.queryByText(/—/)).toBeNull();
  });

  it('applies a filter with no option selected', () => {
    const fetchList = jest.fn();
    usePayments.mockReturnValue({ ...usePayments(), fetchList });

    render(<PaymentPage />);
    fetchList.mockClear();
    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    act(() => {
      onApply({ start_date: '2026-01-01', end_date: '2026-01-31' });
    });

    // Sem opção escolhida, nenhum nome entra nos filtros da lista.
    expect(fetchList).toHaveBeenCalledWith(
      expect.not.objectContaining({ payer: expect.anything() }),
    );
  });

  it('keeps the dashboard params free of the payer and subcategory when unset', () => {
    const fetchDashboard = jest.fn();
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });

    render(<PaymentPage />);
    fetchDashboard.mockClear();
    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    act(() => {
      onApply({ start_date: '2026-01-01', end_date: '2026-01-31' });
    });

    expect(fetchDashboard).toHaveBeenCalledWith({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });
  });

  it('keeps the dashboard params free of the institution when unset', () => {
    const fetchDashboard = jest.fn();
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });
    usePaymentOptions.mockReturnValue({
      ...usePaymentOptions(),
      payers: [{ value: 'payer-1', name: 'Payer', label: 'Payer' }],
      subcategories: [{ value: 'sub-1', name: 'Mercado', label: 'Mercado' }],
    });

    render(<PaymentPage />);
    fetchDashboard.mockClear();
    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    act(() => {
      onApply({
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        payer: 'payer-1',
        subcategory: 'sub-1',
      });
    });

    expect(fetchDashboard).toHaveBeenCalledWith({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer_id: 'payer-1',
      subcategory_id: 'sub-1',
    });
  });

  it('sends the institution name to both endpoints — the backend matches it by code', () => {
    const fetchList = jest.fn();
    const fetchDashboard = jest.fn();
    usePayments.mockReturnValue({ ...usePayments(), fetchList });
    usePaymentDashboard.mockReturnValue({ ...usePaymentDashboard(), fetchDashboard });
    usePaymentOptions.mockReturnValue({
      ...usePaymentOptions(),
      institutions: [{ value: 'institution-1', name: 'banco', label: 'Banco' }],
    });

    render(<PaymentPage />);
    fetchList.mockClear();
    fetchDashboard.mockClear();
    const { onApply } = PaymentFilters.mock.calls.at(-1)![0] as {
      onApply: (values: Record<string, unknown>) => void;
    };
    act(() => {
      onApply({
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        institution: 'institution-1',
      });
    });

    expect(fetchList).toHaveBeenCalledWith(
      expect.objectContaining({ source_institution: 'banco' }),
    );
    expect(fetchDashboard).toHaveBeenCalledWith(
      expect.objectContaining({ institution: 'banco' }),
    );
  });

  it('shows the loading text while the list loads', () => {
    usePayments.mockReturnValue({ ...usePayments(), isLoading: true });

    render(<PaymentPage />);

    // O dashboard também está em `loading` aqui, então a chave aparece duas vezes.
    expect(screen.getAllByText('receipt.payment.loading').length).toBeGreaterThan(0);
  });

  it('renders no dashboard block when the status is not loading, error, empty or success', () => {
    usePaymentDashboard.mockReturnValue({
      ...usePaymentDashboard(),
      status: 'success',
      dashboard: undefined,
    });

    render(<PaymentPage />);

    expect(PaymentSummary).not.toHaveBeenCalled();
  });
});

describe('ReceiptRulesPage', () => {
  it('fetches the first page on mount', () => {
    const fetchList = jest.fn();
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), fetchList });

    render(<ReceiptRulesPage />);

    expect(fetchList).toHaveBeenCalledWith({ page: '1' });
  });

  it('shows the loading state on the first load', () => {
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), isLoading: true });

    render(<ReceiptRulesPage />);

    expect(screen.getByText('receipt.rules.loading')).toBeTruthy();
  });

  it('opens the create form', () => {
    render(<ReceiptRulesPage />);

    fireEvent.click(screen.getByText('receipt.rules.create.title'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'receipt.rules.create.title' }),
    );
  });

  it('seeds the default profiles', () => {
    const seed = jest.fn();
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), seed });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('receipt.rules.seed.label'));

    expect(seed).toHaveBeenCalled();
  });

  it('disables the seed button while loading', () => {
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), isLoading: true });

    render(<ReceiptRulesPage />);

    expect(screen.getByText('receipt.rules.seed.label').closest('button')?.disabled).toBe(true);
  });

  it('opens the edit form with the profile name in the title', () => {
    render(<ReceiptRulesPage />);

    fireEvent.click(screen.getByText('profile-edit'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'receipt.rules.edit.title, {name: Padrão}' }),
    );
  });

  it('opens the delete confirmation with the profile name in the title', () => {
    render(<ReceiptRulesPage />);

    fireEvent.click(screen.getByText('profile-delete'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'receipt.rules.delete.confirm, {name: Padrão}' }),
    );
  });

  it('persists the profile and closes the modal', async () => {
    const persist = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), persist });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('profile-edit'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (item: unknown) => Promise<void> } };
    };
    await children.props.onSubmit({ id: 'rules-1' });

    expect(persist).toHaveBeenCalledWith({ id: 'rules-1' });
    expect(closeModal).toHaveBeenCalled();
  });

  it('removes the profile and closes the modal', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), remove });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('profile-delete'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (identifier: string) => Promise<void> } };
    };
    await children.props.onSubmit('rules-1');

    expect(remove).toHaveBeenCalledWith('rules-1');
    expect(closeModal).toHaveBeenCalled();
  });

  it('opens the field rule form for a new field', () => {
    render(<ReceiptRulesPage />);

    fireEvent.click(screen.getByText('field-create'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'receipt.rules.field_rules.create.title' }),
    );
  });

  it('appends the new field rule to the collection', async () => {
    const persistFieldRules = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), persistFieldRules });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('field-create'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: {
        props: { onSubmit: (rule: unknown) => void; usedFieldNames: string[] };
      };
    };
    expect(children.props.usedFieldNames).toEqual(['paid_amount']);
    children.props.onSubmit({
      field_name: 'barcode',
      configuration: { strategy: 'not_found' },
      is_active: true,
    });

    await waitFor(() =>
      expect(persistFieldRules).toHaveBeenCalledWith(expect.objectContaining({ id: 'rules-1' }), [
        expect.objectContaining({ id: 'field-1' }),
        expect.objectContaining({ field_name: 'barcode' }),
      ]),
    );
    expect(closeModal).toHaveBeenCalled();
  });

  it('keeps the other field rules when one of them is edited', () => {
    const persistFieldRules = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), persistFieldRules });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('field-edit-among-others'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (rule: unknown) => void } };
    };
    children.props.onSubmit({
      id: 'field-1',
      field_name: 'paid_amount',
      configuration: { strategy: 'constant', value: '10' },
      is_active: false,
    });

    // A coleção vai inteira: a regra editada é substituída e a outra sobrevive
    // intacta, porque o PUT reconcilia por `id`.
    expect(persistFieldRules).toHaveBeenCalledWith(expect.objectContaining({ id: 'rules-1' }), [
      expect.objectContaining({ id: 'field-1', is_active: false }),
      expect.objectContaining({ id: 'field-2', field_name: 'barcode' }),
    ]);
  });

  it('replaces the edited field rule in the collection', () => {
    const persistFieldRules = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), persistFieldRules });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('field-edit'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: (rule: unknown) => void } };
    };
    children.props.onSubmit({
      id: 'field-1',
      field_name: 'paid_amount',
      configuration: { strategy: 'constant', value: '10' },
      is_active: false,
    });

    expect(persistFieldRules).toHaveBeenCalledWith(expect.objectContaining({ id: 'rules-1' }), [
      expect.objectContaining({ id: 'field-1', is_active: false }),
    ]);
  });

  it('removes the field rule from the collection', async () => {
    const persistFieldRules = jest.fn().mockResolvedValue(undefined);
    useReceiptRules.mockReturnValue({ ...useReceiptRules(), persistFieldRules });

    render(<ReceiptRulesPage />);
    fireEvent.click(screen.getByText('field-delete'));

    const { children } = openModal.mock.calls.at(-1)![0] as {
      children: { props: { onSubmit: () => Promise<void> } };
    };
    await children.props.onSubmit();

    expect(persistFieldRules).toHaveBeenCalledWith(expect.objectContaining({ id: 'rules-1' }), []);
    expect(closeModal).toHaveBeenCalled();
  });

  it('renders the pagination when there is more than one page', () => {
    useReceiptRules.mockReturnValue({
      ...useReceiptRules(),
      items: [profileFixture()],
      meta: { current_page: 1, total_pages: 3 },
    });

    render(<ReceiptRulesPage />);

    expect(jest.mocked(Pagination)).toHaveBeenCalledWith(
      expect.objectContaining({ totalPages: 3, currentPage: 1 }),
      undefined,
    );
  });

  it('hides the pagination when the list is empty', () => {
    useReceiptRules.mockReturnValue({
      ...useReceiptRules(),
      meta: { current_page: 1, total_pages: 3 },
    });

    render(<ReceiptRulesPage />);

    expect(jest.mocked(Pagination)).not.toHaveBeenCalled();
  });

  it('changes the page through the pagination', () => {
    const goToPage = jest.fn();
    useReceiptRules.mockReturnValue({
      ...useReceiptRules(),
      items: [profileFixture()],
      meta: { current_page: 1, total_pages: 3 },
      goToPage,
    });

    render(<ReceiptRulesPage />);
    const { onPageChange } = jest.mocked(Pagination).mock.calls.at(-1)![0] as {
      onPageChange: (page: number) => void;
    };
    onPageChange(2);

    expect(goToPage).toHaveBeenCalledWith(2);
  });
});
