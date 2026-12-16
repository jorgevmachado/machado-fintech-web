import { fireEvent, render, screen } from '@testing-library/react';

import { CreditCardForm, CreditCardList } from '../components';
import { CreditCardPage } from '../pages';
import useCreditCards from '../hooks/use-credit-cards';
import { CreditCard } from '../schemas';
import { CreditCardBrandsMap } from '../enum';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal }),
    // `CreditCardList` formata o limite com o locale do provider
    useUI: jest.fn(() => ({ locale: 'pt-BR' })),
    Form: jest.fn(() => null),
    Pagination: jest.fn(() => null),
  };
});

jest.mock('../hooks/use-credit-cards', () => ({ __esModule: true, default: jest.fn() }));

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
  fields?: Array<{ name?: string; type: string; options?: Array<{ value: string; label: string }> }>;
};

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function card(overrides: Partial<{ limit: number; lastFourDigits: string; icon: string }> = {}) {
  return CreditCard.tryCreate({
    id: 'card-1',
    name: 'Cartão',
    brand: CreditCardBrandsMap.VISA,
    dueDay: 15,
    closingDay: 5,
    isActive: true,
    createdAt,
    ...overrides,
  });
}

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

const hook = {
  meta: undefined as { current_page: number; total_pages: number } | undefined,
  items: [] as Array<CreditCard>,
  isLoading: false,
  fetchList: jest.fn(),
  persist: jest.fn(),
  goToPage: jest.fn(),
  remove: jest.fn(),
};

describe('CreditCardForm', () => {
  beforeEach(() => jest.clearAllMocks());

  it('prefills every field when editing', () => {
    const item = card({ limit: 1500.5, lastFourDigits: '1234', icon: 'credit-card' });
    render(<CreditCardForm item={item} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({
      icon: 'credit-card',
      name: 'Cartão',
      color: '',
      brand: CreditCardBrandsMap.VISA,
      limit: '1500.50',
      dueDay: '15',
      description: '',
      closingDay: '5',
      lastFourDigits: '1234',
    });
  });

  it('starts empty when creating', () => {
    render(<CreditCardForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toMatchObject({
      name: '',
      brand: '',
      limit: '',
      dueDay: '',
      closingDay: '',
    });
  });

  it('offers every brand in the select', () => {
    render(<CreditCardForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const select = lastFormProps().fields?.find((field) => field.name === 'brand');
    expect(select?.options).toEqual(
      expect.arrayContaining([
        { value: CreditCardBrandsMap.VISA, label: 'card.brand.visa' },
        { value: CreditCardBrandsMap.MASTERCARD, label: 'card.brand.mastercard' },
      ]),
    );
  });

  it.each([
    ['name', { brand: 'VISA', dueDay: '15', closingDay: '5' }],
    ['brand', { name: 'Cartão', dueDay: '15', closingDay: '5' }],
    ['dueDay', { name: 'Cartão', brand: 'VISA', closingDay: '5' }],
    ['closingDay', { name: 'Cartão', brand: 'VISA', dueDay: '15' }],
  ])('blocks the submit when %s is missing', (_field, data) => {
    const onSubmit = jest.fn();
    render(<CreditCardForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.(data as Record<string, string>);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'form.validation.required',
      position: 'top-right',
    });
  });

  it('submits the payload with the numeric day fields', () => {
    const onSubmit = jest.fn();
    render(<CreditCardForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      dueDay: '15',
      closingDay: '5',
      limit: '1.500,50',
      color: '#000',
      icon: 'credit-card',
      description: 'Desc',
      lastFourDigits: '1234',
    });

    expect(onSubmit).toHaveBeenCalledWith({
      id: undefined,
      icon: 'credit-card',
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      limit: 1500.5,
      color: '#000',
      dueDay: 15,
      isActive: true,
      closingDay: 5,
      description: 'Desc',
      lastFourDigits: '1234',
    });
  });

  it('submits without a limit when the field is empty', () => {
    const onSubmit = jest.fn();
    render(<CreditCardForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      dueDay: '15',
      closingDay: '5',
      limit: '',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ limit: undefined }));
  });

  it('preserves the current isActive when editing', () => {
    const onSubmit = jest.fn();
    const item = CreditCard.tryCreate({
      id: 'card-1',
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      dueDay: 15,
      closingDay: 5,
      isActive: false,
      createdAt,
    });
    render(<CreditCardForm item={item} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      dueDay: '15',
      closingDay: '5',
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      id: 'card-1',
      isActive: false,
    }));
  });

  it('alerts with the form message and with the module fallback', () => {
    render(<CreditCardForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    lastFormProps().onError?.({ errorMessage: 'campo inválido' });
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'campo inválido',
      position: 'top-right',
    });

    lastFormProps().onError?.({});
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'card.errors.input',
      position: 'top-right',
    });
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<CreditCardForm onSubmit={jest.fn()} onCancel={onCancel} />);

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const props = Form.mock.calls.at(-1)?.[0] as {
      actions: { cancel: { onClick: () => void } };
    };
    props.actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('CreditCardList', () => {
  it('shows the empty state', () => {
    render(<CreditCardList items={[]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('card.list.empty')).toBeTruthy();
  });

  it('renders the name and the last four digits', () => {
    render(
      <CreditCardList
        items={[card({ lastFourDigits: '1234' })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText('Cartão')).toBeTruthy();
    expect(screen.getByText(/1234/)).toBeTruthy();
  });

  it('omits the last four digits when the card has none', () => {
    render(<CreditCardList items={[card()]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.queryByText(/••••/)).toBeNull();
  });

  it('formats a zero limit instead of treating it as absent', () => {
    render(<CreditCardList items={[card({ limit: 0 })]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    // zero é um limite válido: renderiza o resumo, não o texto de "sem limite"
    expect(screen.queryByText('card.summary_no_limit')).toBeNull();
    expect(screen.getByText('card.summary')).toBeTruthy();
  });

  it('renders the brand label and the icon when present', () => {
    render(
      <CreditCardList
        items={[card({ icon: 'credit-card' })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText('Visa')).toBeTruthy();
    expect(screen.getByLabelText('credit-card')).toBeTruthy();
  });

  it('renders the initial letter when the card has no icon', () => {
    render(<CreditCardList items={[card()]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('C')).toBeTruthy();
  });

  it('falls back to the i18n key for the OTHER brand', () => {
    const other = CreditCard.tryCreate({
      id: 'card-other',
      name: 'Cartão',
      brand: CreditCardBrandsMap.OTHER,
      dueDay: 15,
      closingDay: 5,
      isActive: true,
      createdAt,
    });

    render(<CreditCardList items={[other]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('card.brand.other')).toBeTruthy();
  });

  /**
   * `formatMoney` devolve `undefined` quando `Money` falha, e a lista cai no
   * texto de "sem limite". Um locale desconhecido é o gatilho do erro.
   */
  it('shows the no-limit text when the money formatting fails', () => {
    const { useUI } = jest.requireMock('@fintech/ui') as { useUI: jest.Mock };
    useUI.mockReturnValueOnce({ locale: 'xx-XX' });

    render(<CreditCardList items={[card({ limit: 50 })]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('card.summary_no_limit')).toBeTruthy();
  });

  it('shows the no-limit text when the card has no limit', () => {
    render(<CreditCardList items={[card()]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('card.summary_no_limit')).toBeTruthy();
  });

  it('calls onEdit and onDelete with the clicked card', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const item = card();

    render(<CreditCardList items={[item]} onEdit={onEdit} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('edit'));
    fireEvent.click(screen.getByLabelText('trash'));

    expect(onEdit).toHaveBeenCalledWith(item);
    expect(onDelete).toHaveBeenCalledWith(item);
  });
});

describe('CreditCardPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hook.meta = undefined;
    hook.items = [];
    hook.isLoading = false;
    jest.mocked(useCreditCards).mockReturnValue(hook as never);
  });

  it('loads the first page on mount', () => {
    render(<CreditCardPage />);

    expect(hook.fetchList).toHaveBeenCalledWith({ page: '1' });
  });

  it('shows the loading text', () => {
    hook.isLoading = true;
    render(<CreditCardPage />);

    expect(screen.getByText('card.list.loading')).toBeTruthy();
  });

  it('opens the create modal', () => {
    render(<CreditCardPage />);

    fireEvent.click(screen.getByText('card.create.title'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'card.create.title' }),
    );
  });

  it('opens the edit modal with the card name', () => {
    hook.items = [card()];
    render(<CreditCardPage />);

    fireEvent.click(screen.getByLabelText('edit'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'card.edit.title, {name: Cartão}' }),
    );
  });

  it('persists the submitted payload', async () => {
    render(<CreditCardPage />);
    fireEvent.click(screen.getByText('card.create.title'));

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (item: unknown) => Promise<void> } };
    };
    await config.children.props.onSubmit({ name: 'Novo' });

    expect(hook.persist).toHaveBeenCalledWith({ name: 'Novo' });
    expect(closeModal).toHaveBeenCalled();
  });

  it('removes the card through the delete modal', async () => {
    hook.items = [card()];
    render(<CreditCardPage />);

    fireEvent.click(screen.getByLabelText('trash'));
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('card-1');

    expect(hook.remove).toHaveBeenCalledWith('card-1');
  });

  it('renders the pagination and forwards the page change', () => {
    const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
    hook.items = [card()];
    hook.meta = { current_page: 1, total_pages: 3 };
    render(<CreditCardPage />);

    const props = Pagination.mock.calls.at(-1)?.[0] as {
      totalPages: number;
      onPageChange: (page: number) => void;
    };
    expect(props.totalPages).toBe(3);
    props.onPageChange(2);
    expect(hook.goToPage).toHaveBeenCalledWith(2);
  });

  it('hides the pagination when there are no items', () => {
    const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
    hook.meta = { current_page: 1, total_pages: 3 };
    render(<CreditCardPage />);

    expect(Pagination).not.toHaveBeenCalled();
  });
});