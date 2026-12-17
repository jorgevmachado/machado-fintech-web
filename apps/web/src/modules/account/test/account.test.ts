import { DateVO } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import { AccountTypesList, AccountTypesMap } from '../enum';
import { Account } from '../schemas';
import { accountApiService } from '../services/api';
import { accountBffService } from '../services/bff';
import type { AccountApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const accountProps = {
  id: 'account-1',
  icon: 'wallet',
  type: AccountTypesMap.CHECKING,
  name: 'Conta corrente',
  color: '#6366f1',
  agency: '0001',
  isActive: true,
  description: 'Conta principal',
  accountNumber: '12345-6',
  financialInstitution: 'Banco X',
  createdAt,
};

const apiData: AccountApiData = {
  id: 'account-1',
  icon: 'wallet',
  type: AccountTypesMap.CHECKING,
  name: 'Conta corrente',
  color: '#6366f1',
  agency: '0001',
  is_active: true,
  description: 'Conta principal',
  account_number: '12345-6',
  financial_institution: 'Banco X',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

function apiInternals() {
  return accountApiService as unknown as {
    toData: (data: AccountApiData) => Account;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
    mapEmptyStringsToNull: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return accountBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe('Account schema', () => {
  it('creates the entity with every field', () => {
    expect(Account.tryCreate(accountProps)).toMatchObject(accountProps);
  });

  it('rejects an invalid created_at', () => {
    expect(() => Account.tryCreate({ ...accountProps, createdAt: new Date('invalid') }))
      .toThrow('Invalid account created_at');
  });

  it('rejects invalid optional dates', () => {
    expect(() => Account.tryCreate({ ...accountProps, updatedAt: new Date('invalid') }))
      .toThrow('Invalid account updated_at');
    expect(() => Account.tryCreate({ ...accountProps, deletedAt: new Date('invalid') }))
      .toThrow('Invalid account deleted_at');
  });

  it('converts the entity back into a plain object without losing fields', () => {
    const account = Account.tryCreate(accountProps);

    expect(Account.toInterface(account)).toEqual(accountProps);
  });
});

describe('Account enum', () => {
  it('lists every supported type', () => {
    expect(AccountTypesList).toEqual(Object.values(AccountTypesMap));
  });
});

describe('Account API service', () => {
  it('maps the snake_case payload into the camelCase domain', () => {
    const account = apiInternals().toData(apiData);

    expect(account).toMatchObject({
      id: 'account-1',
      type: AccountTypesMap.CHECKING,
      isActive: true,
      accountNumber: '12345-6',
      financialInstitution: 'Banco X',
      createdAt,
    });
    expect(account.updatedAt).toEqual(new Date('2026-02-01T00:00:00.000Z'));
    expect(account.deletedAt).toBeUndefined();
  });

  it('rejects an invalid created_at', () => {
    expect(() => apiInternals().toData({ ...apiData, created_at: 'nope' }))
      .toThrow('Invalid account created_at');
  });

  it('forwards every declared filter', () => {
    expect(
      apiInternals().toFilterApiData({
        name: 'Conta',
        agency: '0001',
        accountNumber: '12345-6',
        financialInstitution: 'Banco X',
        isActive: 'true',
        page: '2',
      }),
    ).toEqual({
      page: '2',
      limit: '12',
      name: 'Conta',
      agency: '0001',
      account_number: '12345-6',
      financial_institution: 'Banco X',
      is_active: true,
    });
  });

  it('omits filters that are absent and maps isActive false', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
    expect(apiInternals().toFilterApiData({ isActive: 'false' })).toEqual({
      is_active: false,
    });
  });

  it('builds the persist payload with every provided field', () => {
    expect(
      apiInternals().toPersistApiData({
        icon: 'wallet',
        type: AccountTypesMap.SAVINGS,
        name: 'Poupança',
        color: '#000',
        agency: '0002',
        is_active: false,
        description: 'Reserva',
        account_number: '999',
        financial_institution: 'Banco Y',
      }),
    ).toEqual({
      icon: 'wallet',
      type: AccountTypesMap.SAVINGS,
      name: 'Poupança',
      color: '#000',
      agency: '0002',
      is_active: false,
      description: 'Reserva',
      account_number: '999',
      financial_institution: 'Banco Y',
    });
  });

  it('defaults is_active to true, drops empty optional fields and nulls the institution', () => {
    expect(
      apiInternals().toPersistApiData({
        type: AccountTypesMap.CASH,
        name: 'Carteira',
        icon: '',
        color: '',
        agency: '',
        description: '',
        account_number: '',
        financial_institution: '',
      }),
    ).toEqual({
      type: AccountTypesMap.CASH,
      name: 'Carteira',
      is_active: true,
      // A instituição é o único opcional que precisa do `null` explícito:
      // omitida, o PUT (`partial=True`) manteria o valor antigo no backend.
      financial_institution: null,
    });
  });

  it('rejects an unsupported account type', () => {
    expect(() =>
      apiInternals().toPersistApiData({ type: 'CRYPTO', name: 'Carteira' }),
    ).toThrow(ServiceValidationError);
  });

  it('keeps the institution when fed with the BFF output, not a camelCase body', () => {
    // O `toPersistApiData` recebe o que o `AccountBffService.toPersist`
    // devolve. Este teste amarra as duas camadas: antes, ler camelCase aqui
    // descartava a instituição em silêncio e a conta era salva sem ela.
    const bffBody = bffInternals().toPersist({
      type: AccountTypesMap.CHECKING,
      name: 'Conta',
      isActive: true,
      accountNumber: '123',
      financialInstitution: 'Nubank',
    });

    expect(apiInternals().toPersistApiData(bffBody)).toEqual({
      type: AccountTypesMap.CHECKING,
      name: 'Conta',
      is_active: true,
      account_number: '123',
      financial_institution: 'Nubank',
    });
  });

  it('turns a cleared institution into null so the PUT actually erases it', () => {
    // Cadeia real do update: form entrega `''` → BFF traduz para snake_case →
    // `mapEmptyStringsToNull` converte para `null` → o serviço precisa manter
    // esse `null`. Se ele fosse descartado, o PUT omitiria a chave e o backend
    // (`partial=True`) manteria a instituição antiga.
    const bffBody = bffInternals().toPersist({
      type: AccountTypesMap.CHECKING,
      name: 'Conta',
      isActive: true,
      financialInstitution: '',
    });
    const cleanBody = apiInternals().mapEmptyStringsToNull(bffBody);

    expect(apiInternals().toPersistApiData(cleanBody))
      .toEqual(expect.objectContaining({ financial_institution: null }));
  });

  it('omits the institution key entirely when the field never existed', () => {
    // Diferente de "limpou o campo" (`null`), aqui a chave nem veio no corpo —
    // omitir é o certo, senão todo create apagaria um valor que ninguém tocou.
    expect(
      apiInternals().toPersistApiData({
        type: AccountTypesMap.CASH,
        name: 'Carteira',
      }),
    ).toEqual({ type: AccountTypesMap.CASH, name: 'Carteira', is_active: true });
  });

  it('rejects a missing name', () => {
    expect(() =>
      apiInternals().toPersistApiData({ type: AccountTypesMap.CASH }),
    ).toThrow(ServiceValidationError);
  });
});

describe('Account BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps every camelCase filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        page: '2',
        limit: '10',
        order_by: 'name',
        clean_cache: true,
        with_deleted: true,
        name: 'Conta',
        agency: '0001',
        isActive: false,
        accountNumber: '12345-6',
        financialInstitution: 'Banco X',
      }),
    ).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Conta',
      agency: '0001',
      is_active: false,
      account_number: '12345-6',
      financial_institution: 'Banco X',
    });
  });

  it('keeps isActive false instead of dropping it', () => {
    expect(bffInternals().toFilter({ isActive: false })).toEqual({ is_active: false });
  });

  it('drops an explicit with_deleted: false', () => {
    expect(bffInternals().toFilter({ with_deleted: false })).toEqual({});
  });

  it('returns an empty object when no filter is set', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('maps the persist payload into the API naming', () => {
    expect(
      bffInternals().toPersist({
        icon: 'wallet',
        type: AccountTypesMap.CHECKING,
        name: 'Conta',
        color: '#000',
        agency: '0001',
        isActive: true,
        description: 'Principal',
        accountNumber: '123',
        financialInstitution: 'Banco X',
      }),
    ).toEqual({
      icon: 'wallet',
      type: AccountTypesMap.CHECKING,
      name: 'Conta',
      color: '#000',
      agency: '0001',
      is_active: true,
      description: 'Principal',
      account_number: '123',
      financial_institution: 'Banco X',
    });
  });
});

describe('DateVO conversion', () => {
  it('turns an ISO string into a Date', () => {
    expect(DateVO.format.dateTimeStringToDate('2026-01-01T00:00:00.000Z')).toEqual(createdAt);
  });
});