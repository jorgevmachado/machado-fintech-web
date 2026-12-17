import { fireEvent, render, screen } from '@testing-library/react';

import { AccountForm, AccountList } from '../components';
import { AccountPage } from '../pages';
import useAccounts from '../hooks/use-accounts';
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

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
  fields?: Array<{ name?: string; type: string; options?: Array<{ value: string; label: string }> }>;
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
  beforeEach(() => jest.clearAllMocks());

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
      account_number: '123',
      financial_institution: 'Banco X',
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
      account_number: '',
      financial_institution: '',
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
      financialInstitution: 'Banco',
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
      financialInstitution: 'Banco',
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