import { fireEvent, render, screen } from '@testing-library/react';

import { AccountForm, AccountList } from '../components';
import { AccountPage } from '../pages';
import useAccounts from '../hooks/use-accounts';
import useAccountInstitutionOptions from '../hooks/use-account-institution-options';
import { Account } from '../schemas';
import { AccountTypesMap } from '../enum';

const showAlert = jest.fn();
const openModal = jest.fn();
const closeModal = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal }),
    Form: jest.fn(() => null),
    Pagination: jest.fn(() => null),
  };
});

jest.mock('../hooks/use-accounts', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../hooks/use-account-institution-options', () => ({
  __esModule: true,
  default: jest.fn(),
  // Mantém o predicado real: é ele que o form injeta em `filterOptions`.
  filterAccountInstitutionOptions: jest.requireActual(
    '../hooks/use-account-institution-options',
  ).filterAccountInstitutionOptions,
}));

const institutionOptions = [
  { key: 'Nubank', value: 'Nubank', label: 'Nubank' },
  { key: 'Itaú Unibanco', value: 'Itaú Unibanco', label: 'Itaú Unibanco' },
];

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
  actions?: { submit?: { disabled?: boolean } };
  fields?: Array<{
    name?: string;
    type: string;
    placeholder?: string;
    options?: Array<{ value: string; label: string }>;
    presentation?: {
      noResultsText?: string;
      isLoading?: boolean;
      loadingPlaceholder?: string;
      filterOptions?: (option: { key?: string; label?: string; value: string; description?: string }, query: string) => boolean;
    };
  }>;
};

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function account(name = 'Conta') {
  return Account.tryCreate({
    id: 'account-1',
    name,
    type: AccountTypesMap.CHECKING,
    isActive: true,
    createdAt,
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
  items: [] as Array<Account>,
  isLoading: false,
  fetchList: jest.fn(),
  persist: jest.fn(),
  goToPage: jest.fn(),
  remove: jest.fn(),
};

describe('AccountForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAccountInstitutionOptions).mockReturnValue({
      options: institutionOptions,
      isLoading: false,
    });
  });

  it('prefills every field when editing', () => {
    const item = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.SAVINGS,
      isActive: false,
      icon: 'wallet',
      color: '#000',
      agency: '0001',
      description: 'Reserva',
      accountNumber: '123',
      financialInstitution: 'Banco X',
      createdAt,
    });

    render(<AccountForm item={item} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({
      icon: 'wallet',
      name: 'Conta',
      type: AccountTypesMap.SAVINGS,
      color: '#000',
      agency: '0001',
      description: 'Reserva',
      accountNumber: '123',
      financialInstitution: 'Banco X',
    });
  });

  it('starts empty when creating', () => {
    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({
      icon: '',
      name: '',
      type: '',
      color: '',
      agency: '',
      description: '',
      accountNumber: '',
      financialInstitution: '',
    });
  });

  it('offers every account type in the select', () => {
    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const select = lastFormProps().fields?.find((field) => field.name === 'type');
    expect(select?.options).toEqual(
      expect.arrayContaining([
        { value: AccountTypesMap.CHECKING, label: 'account.type.checking' },
        { value: AccountTypesMap.SAVINGS, label: 'account.type.savings' },
      ]),
    );
  });

  it.each([
    ['missing name', { type: AccountTypesMap.CASH }],
    ['missing type', { name: 'Conta' }],
    ['blank name', { name: '   ', type: AccountTypesMap.CASH }],
  ])('blocks the submit and alerts for a %s', (_label, data) => {
    const onSubmit = jest.fn();
    render(<AccountForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.(data as Record<string, string>);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'form.validation.required',
      position: 'top-right',
    });
  });

  it('submits the payload keeping isActive true for a new account', () => {
    const onSubmit = jest.fn();
    render(<AccountForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Nova',
      type: AccountTypesMap.CASH,
      agency: '0001',
      accountNumber: '1',
      financialInstitution: 'Nubank',
      color: '#fff',
      icon: 'wallet',
      description: 'Desc',
    });

    expect(onSubmit).toHaveBeenCalledWith({
      id: undefined,
      icon: 'wallet',
      type: AccountTypesMap.CASH,
      name: 'Nova',
      color: '#fff',
      agency: '0001',
      isActive: true,
      description: 'Desc',
      accountNumber: '1',
      financialInstitution: 'Nubank',
    });
  });

  it('offers the institution list as an autocomplete field', () => {
    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const field = lastFormProps().fields?.find(
      (candidate) => candidate.name === 'financialInstitution',
    );

    expect(field?.type).toBe('autocomplete');
    expect(field?.options).toEqual(institutionOptions);
    expect(field?.presentation?.noResultsText).toBe(
      'account.form.financial_institution.empty',
    );
    // Sem `filterOptions`, o default do componente compara texto cru e
    // "itau" não encontraria "Itaú Unibanco".
    expect(field?.presentation?.filterOptions?.(
      { key: 'Itaú Unibanco', value: 'Itaú Unibanco', label: 'Itaú Unibanco' },
      'itau',
    )).toBe(true);
  });

  it('exposes the loading state to assistive tech and a readable placeholder', () => {
    jest.mocked(useAccountInstitutionOptions).mockReturnValue({
      options: [],
      isLoading: true,
    });

    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const field = lastFormProps().fields?.find(
      (candidate) => candidate.name === 'financialInstitution',
    );

    // `isLoading` vira `aria-busy` no Input; sem `loadingPlaceholder` o
    // componente anunciaria o default em inglês `Loading financialInstitution...`.
    expect(field?.presentation?.isLoading).toBe(true);
    expect(field?.presentation?.loadingPlaceholder).toBe(
      'account.form.financial_institution.loading',
    );
  });

  it('shows the loading placeholder while the institutions are being fetched', () => {
    jest.mocked(useAccountInstitutionOptions).mockReturnValue({
      options: [],
      isLoading: true,
    });

    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const field = lastFormProps().fields?.find(
      (candidate) => candidate.name === 'financialInstitution',
    );

    expect(field?.placeholder).toBe('account.form.financial_institution.loading');
  });

  it('does not claim there are no institutions while the list is still loading', () => {
    jest.mocked(useAccountInstitutionOptions).mockReturnValue({
      options: [],
      isLoading: true,
    });

    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const field = lastFormProps().fields?.find(
      (candidate) => candidate.name === 'financialInstitution',
    );

    // Com a lista vazia e carregando, "nenhuma encontrada" seria mentira.
    expect(field?.presentation?.noResultsText).toBe(
      'account.form.financial_institution.loading',
    );
  });

  it('disables the submit while the institutions are loading', () => {
    jest.mocked(useAccountInstitutionOptions).mockReturnValue({
      options: [],
      isLoading: true,
    });

    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const actions = lastFormProps().actions;

    // Sem a lista não há como validar o campo; salvar aqui bloquearia um
    // valor válido com uma mensagem enganosa.
    expect(actions?.submit?.disabled).toBe(true);
  });

  it('keeps the submit enabled once the institutions are loaded', () => {
    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().actions?.submit?.disabled).toBe(false);
  });

  it('blocks the submit when the institution is not in the list', () => {
    const onSubmit = jest.fn();
    render(<AccountForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Nova',
      type: AccountTypesMap.CASH,
      financialInstitution: 'Banco Inexistente',
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'account.form.financial_institution.invalid',
      position: 'top-right',
    });
  });

  it('sends an empty string when the optional field is blank so the API can clear it', () => {
    const onSubmit = jest.fn();
    render(<AccountForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Nova',
      type: AccountTypesMap.CASH,
      financialInstitution: '   ',
    });

    // `undefined` faria o PUT omitir a chave e o backend preservaria a
    // instituição antiga; `''` é o que o serviço converte em `null` para apagar.
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ financialInstitution: '' }),
    );
  });

  it('lets an edit through when the stored institution is no longer in the list', () => {
    const onSubmit = jest.fn();
    const item = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.CHECKING,
      isActive: true,
      financialInstitution: 'Banco Removido',
      createdAt,
    });
    render(<AccountForm item={item} onSubmit={onSubmit} onCancel={jest.fn()} />);

    // O usuário só renomeou a conta; a instituição é a mesma que já estava
    // gravada. Bloquear aqui impediria qualquer edição dessa conta.
    lastFormProps().onSuccess?.({
      name: 'Conta renomeada',
      type: AccountTypesMap.CHECKING,
      financialInstitution: 'Banco Removido',
    });

    expect(showAlert).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Conta renomeada',
      financialInstitution: 'Banco Removido',
    }));
  });

  it('still blocks an edit that swaps in an unknown institution', () => {
    const onSubmit = jest.fn();
    const item = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.CHECKING,
      isActive: true,
      financialInstitution: 'Banco Removido',
      createdAt,
    });
    render(<AccountForm item={item} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({
      name: 'Conta',
      type: AccountTypesMap.CHECKING,
      financialInstitution: 'Outro Banco Fantasma',
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'account.form.financial_institution.invalid',
      position: 'top-right',
    });
  });

  it('preserves the current isActive when editing', () => {
    const onSubmit = jest.fn();
    const item = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.CASH,
      isActive: false,
      createdAt,
    });
    render(<AccountForm item={item} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ name: 'Conta', type: AccountTypesMap.CASH });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      id: 'account-1',
      isActive: false,
    }));
  });

  it('alerts with the form message and with the module fallback', () => {
    render(<AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    lastFormProps().onError?.({ errorMessage: 'campo inválido' });
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'campo inválido',
      position: 'top-right',
    });

    lastFormProps().onError?.({});
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'account.errors.input',
      position: 'top-right',
    });
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<AccountForm onSubmit={jest.fn()} onCancel={onCancel} />);

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const props = Form.mock.calls.at(-1)?.[0] as {
      actions: { cancel: { onClick: () => void } };
    };
    props.actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });
});

describe('AccountList', () => {
  it('shows the empty state', () => {
    render(<AccountList items={[]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('account.list.empty')).toBeTruthy();
  });

  it('renders the name, the type badge and the institution', () => {
    const item = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.CHECKING,
      isActive: true,
      financialInstitution: 'Banco X',
      createdAt,
    });

    render(<AccountList items={[item]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('Conta')).toBeTruthy();
    expect(screen.getByText('account.type.checking')).toBeTruthy();
    expect(screen.getByText('Banco X')).toBeTruthy();
  });

  it('renders the icon when present and the initial letter otherwise', () => {
    const withIcon = Account.tryCreate({
      id: 'account-1',
      name: 'Conta',
      type: AccountTypesMap.CASH,
      isActive: true,
      icon: 'wallet',
      createdAt,
    });
    const withoutIcon = Account.tryCreate({
      id: 'account-2',
      name: 'alfa',
      type: AccountTypesMap.CASH,
      isActive: true,
      createdAt,
    });

    const { rerender } = render(
      <AccountList items={[withIcon]} onEdit={jest.fn()} onDelete={jest.fn()} />,
    );
    expect(screen.getByLabelText('wallet')).toBeTruthy();

    rerender(<AccountList items={[withoutIcon]} onEdit={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('calls onEdit and onDelete with the clicked account', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const item = account();

    render(<AccountList items={[item]} onEdit={onEdit} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('edit'));
    fireEvent.click(screen.getByLabelText('trash'));

    expect(onEdit).toHaveBeenCalledWith(item);
    expect(onDelete).toHaveBeenCalledWith(item);
  });
});

describe('AccountPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hook.meta = undefined;
    hook.items = [];
    hook.isLoading = false;
    jest.mocked(useAccounts).mockReturnValue(hook as never);
  });

  it('loads the first page on mount', () => {
    render(<AccountPage />);

    expect(hook.fetchList).toHaveBeenCalledWith({ page: '1' });
  });

  it('shows the loading text', () => {
    hook.isLoading = true;
    render(<AccountPage />);

    expect(screen.getByText('account.list.loading')).toBeTruthy();
  });

  it('opens the create modal', () => {
    render(<AccountPage />);

    fireEvent.click(screen.getByText('account.create.title'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'account.create.title' }),
    );
  });

  it('opens the edit modal with the account name', () => {
    hook.items = [account('Original')];
    render(<AccountPage />);

    fireEvent.click(screen.getByLabelText('edit'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'account.edit.title, {name: Original}' }),
    );
  });

  it('persists the submitted payload', async () => {
    render(<AccountPage />);
    fireEvent.click(screen.getByText('account.create.title'));

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (item: unknown) => Promise<void> } };
    };
    await config.children.props.onSubmit({ name: 'Nova' });

    expect(hook.persist).toHaveBeenCalledWith({ name: 'Nova' });
    expect(closeModal).toHaveBeenCalled();
  });

  it('removes the account through the delete modal', async () => {
    hook.items = [account()];
    render(<AccountPage />);

    fireEvent.click(screen.getByLabelText('trash'));
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('account-1');

    expect(hook.remove).toHaveBeenCalledWith('account-1');
  });

  it('renders the pagination and forwards the page change', () => {
    const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
    hook.items = [account()];
    hook.meta = { current_page: 1, total_pages: 3 };
    render(<AccountPage />);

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
    render(<AccountPage />);

    expect(Pagination).not.toHaveBeenCalled();
  });
});