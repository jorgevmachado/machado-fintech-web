import { render, screen } from '@testing-library/react';

import { UIProvider } from '@fintech/ui';

import AccountForm from '../components/form/AccountForm';
import { Account } from '../schemas';
import { AccountTypesMap } from '../enum';

/**
 * Estes testes usam o `Form` **real** de `@fintech/ui`, não um mock. O
 * `AccountForm` declara `initialValues` e o `Form` lê
 * `controller.getValue(field.name)` — se as chaves de `initialValues` não
 * baterem com os `name` dos campos, o prefill quebra silenciosamente. Um mock
 * do `Form` só compara o objeto e não pega isso.
 */

jest.mock('../hooks/use-account-institution-options', () => ({
  __esModule: true,
  default: () => ({
    options: [{ key: 'Nubank', value: 'Nubank', label: 'Nubank' }],
    isLoading: false,
  }),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function renderWithProvider(node: React.ReactNode) {
  return render(
    <UIProvider locales={[{ 'en-US': {}, 'pt-BR': {}, 'es-UE': {} }]}>
      {node}
    </UIProvider>,
  );
}

function editItem() {
  return Account.tryCreate({
    id: 'account-1',
    name: 'Conta Corrente',
    type: AccountTypesMap.CHECKING,
    isActive: true,
    agency: '0001',
    accountNumber: '998877',
    financialInstitution: 'Nubank',
    createdAt,
  });
}

describe('AccountForm prefill through the real Form', () => {
  it('shows the saved institution in the autocomplete when editing', () => {
    renderWithProvider(
      <AccountForm item={editItem()} onSubmit={jest.fn()} onCancel={jest.fn()} />,
    );

    expect(screen.getByDisplayValue('Nubank')).toBeTruthy();
  });

  it('shows the saved account number when editing', () => {
    renderWithProvider(
      <AccountForm item={editItem()} onSubmit={jest.fn()} onCancel={jest.fn()} />,
    );

    expect(screen.getByDisplayValue('998877')).toBeTruthy();
  });

  it('starts with empty institution and account number when creating', () => {
    const { container } = renderWithProvider(
      <AccountForm onSubmit={jest.fn()} onCancel={jest.fn()} />,
    );

    const institution = container.querySelector<HTMLInputElement>(
      'input[name="financialInstitution"]',
    );
    const accountNumber = container.querySelector<HTMLInputElement>(
      'input[name="accountNumber"]',
    );

    expect(institution?.value).toBe('');
    expect(accountNumber?.value).toBe('');
  });
});
