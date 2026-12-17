import { DateVO } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import {
  isDirection,
  isTransactionStatus,
  TransactionDirectionMap,
  TransactionStatusList,
  TransactionStatusMap,
} from '../enum';
import { Transaction } from '../schemas';
import { transactionApiService } from '../services/api';
import { transactionBffService } from '../services/bff';
import { toPayment } from '../../shared/nested';

import type { TransactionApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expectedOn = new Date('2026-11-10T00:00:00.000Z');

const account = {
  id: 'account-1',
  type: 'CHECKING' as const,
  name: 'Conta corrente',
  isActive: true,
  createdAt,
};

const creditCard = {
  id: 'card-1',
  name: 'Cartão',
  brand: 'VISA' as const,
  dueDay: 10,
  isActive: true,
  closingDay: 3,
  createdAt,
};

const subcategory = {
  id: 'sub-1',
  name: 'Mercado',
  order: 1,
  is_active: true,
  created_at: createdAt,
};

const payment = toPayment({
  id: 'payment-1',
  amount: '10.50',
  payer: { id: 'payer-1', name: 'Pagador', created_at: createdAt.toISOString() },
  receipt: { id: 'receipt-1', name: 'Recibo', value: '10.50', created_at: createdAt.toISOString() },
  subcategory: {
    id: 'sub-1',
    name: 'Mercado',
    order: 1,
    is_active: true,
    created_at: createdAt.toISOString(),
  },
  beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', created_at: createdAt.toISOString() },
  payment_date: '2026-01-01',
  source_institution: {
    id: 'institution-1',
    name: 'Banco',
    name_code: 'banco',
    created_at: createdAt.toISOString(),
  },
  created_at: createdAt.toISOString(),
} as never);

const transactionProps = {
  id: 'transaction-1',
  name: 'Mercado',
  note: 'Compra do mês',
  value: 123.45,
  status: TransactionStatusMap.PENDING,
  account,
  direction: TransactionDirectionMap.OUT,
  expected_on: expectedOn,
  createdAt,
};

const apiData: TransactionApiData = {
  id: 'transaction-1',
  name: 'Mercado',
  note: 'Compra do mês',
  value: '123.45',
  status: TransactionStatusMap.PENDING,
  account: {
    id: 'account-1',
    type: 'CHECKING',
    name: 'Conta corrente',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  direction: TransactionDirectionMap.OUT,
  expected_on: '2026-11-10',
  created_at: '2026-01-01T00:00:00.000Z',
};

function apiInternals() {
  return transactionApiService as unknown as {
    toData: (data: TransactionApiData) => Transaction;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return transactionBffService as unknown as {
    toData: (data: Transaction) => Transaction;
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe('Transaction enum', () => {
  it('recognises a supported status', () => {
    expect(isTransactionStatus(TransactionStatusMap.SETTLED)).toBe(true);
    expect(isTransactionStatus('ARCHIVED')).toBe(false);
    expect(isTransactionStatus(undefined)).toBe(false);
  });

  it('recognises a supported direction', () => {
    expect(isDirection(TransactionDirectionMap.IN)).toBe(true);
    expect(isDirection('SIDEWAYS')).toBe(false);
    expect(isDirection(1)).toBe(false);
  });

  it('lists every supported status', () => {
    expect(TransactionStatusList).toEqual(Object.values(TransactionStatusMap));
  });
});

describe('Transaction schema', () => {
  it('creates the entity with every field', () => {
    const transaction = Transaction.tryCreate(transactionProps);

    expect(transaction).toMatchObject({
      id: 'transaction-1',
      name: 'Mercado',
      note: 'Compra do mês',
      value: 123.45,
      status: TransactionStatusMap.PENDING,
      direction: TransactionDirectionMap.OUT,
      expected_on: expectedOn,
      createdAt,
    });
    expect(transaction.account.name).toBe('Conta corrente');
  });

  it('rejects an invalid created_at', () => {
    expect(() => Transaction.tryCreate({ ...transactionProps, createdAt: new Date('invalid') }))
      .toThrow('Invalid transaction created_at');
  });

  it('rejects invalid optional dates', () => {
    expect(() => Transaction.tryCreate({ ...transactionProps, updatedAt: new Date('invalid') }))
      .toThrow('Invalid transaction updated_at');
    expect(() => Transaction.tryCreate({ ...transactionProps, deletedAt: new Date('invalid') }))
      .toThrow('Invalid transaction deleted_at');
  });

  it('round-trips every field through toInterface', () => {
    const transaction = Transaction.tryCreate(transactionProps);

    expect(Transaction.toInterface(transaction)).toMatchObject({
      id: 'transaction-1',
      name: 'Mercado',
      value: 123.45,
      status: TransactionStatusMap.PENDING,
      direction: TransactionDirectionMap.OUT,
    });
  });

  it('maps the optional nested resources of the API payload', () => {
    const transaction = apiInternals().toData({
      ...apiData,
      credit_card: {
        id: 'card-1',
        name: 'Cartão',
        brand: 'VISA',
        due_day: 10,
        is_active: true,
        closing_day: 3,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      subcategory: {
        id: 'sub-1',
        name: 'Mercado',
        order: 1,
        is_active: true,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      receipt_payment: {
        id: 'payment-1',
        amount: '10.50',
        payer: { id: 'payer-1', name: 'Pagador', created_at: '2026-01-01T00:00:00.000Z' },
        receipt: {
          id: 'receipt-1',
          status: 'PENDING',
          file_name: 'recibo.pdf',
          file_type: 'application/pdf',
          file_size: '1024',
          created_at: '2026-01-01T00:00:00.000Z',
        } as never,
        subcategory: {
          id: 'sub-1',
          name: 'Mercado',
          order: 1,
          is_active: true,
          created_at: '2026-01-01T00:00:00.000Z',
        },
        beneficiary: {
          id: 'beneficiary-1',
          name: 'Beneficiário',
          created_at: '2026-01-01T00:00:00.000Z',
        },
        payment_date: '2026-01-01',
        source_institution: {
          id: 'institution-1',
          name: 'Banco',
          name_code: 'banco',
          created_at: '2026-01-01T00:00:00.000Z',
        },
        created_at: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(transaction.credit_card?.id).toBe('card-1');
    expect(transaction.subcategory?.id).toBe('sub-1');
    expect(transaction.receipt_payment?.id).toBe('payment-1');
  });

  it('keeps the optional nested resources when they are present', () => {
    const transaction = Transaction.tryCreate({
      ...transactionProps,
      credit_card: {
        id: 'card-1',
        name: 'Cartão',
        brand: 'VISA' as never,
        dueDay: 10,
        isActive: true,
        closingDay: 3,
        createdAt,
      },
      subcategory: {
        id: 'sub-1',
        name: 'Mercado',
        order: 1,
        is_active: true,
        created_at: createdAt,
      },
    });

    expect(transaction.credit_card?.name).toBe('Cartão');
    expect(transaction.subcategory?.name).toBe('Mercado');
    expect(Transaction.toInterface(transaction).subcategory).toMatchObject({ id: 'sub-1' });
  });
});

describe('Transaction API service', () => {
  it('maps the snake_case payload into the camelCase domain', () => {
    const transaction = apiInternals().toData(apiData);

    expect(transaction).toMatchObject({
      id: 'transaction-1',
      name: 'Mercado',
      value: 123.45,
      status: TransactionStatusMap.PENDING,
      direction: TransactionDirectionMap.OUT,
      createdAt,
    });
    expect(transaction.expected_on).toEqual(expectedOn);
    expect(transaction.settled_on).toBeUndefined();
  });

  it('parses the date-only fields as UTC midnight', () => {
    const transaction = apiInternals().toData({ ...apiData, settled_on: '2026-11-12' });

    expect(DateVO.format.dateToDateString(transaction.settled_on)).toBe('2026-11-12');
  });

  it('rejects an invalid created_at', () => {
    expect(() => apiInternals().toData({ ...apiData, created_at: 'nope' }))
      .toThrow('Invalid transaction created_at');
  });

  it('forwards every declared filter', () => {
    expect(
      apiInternals().toFilterApiData({
        name: 'Mercado',
        status: TransactionStatusMap.SETTLED,
        direction: TransactionDirectionMap.IN,
        page: '2',
      }),
    ).toEqual({
      page: '2',
      limit: '12',
      name: 'Mercado',
      status: TransactionStatusMap.SETTLED,
      direction: TransactionDirectionMap.IN,
    });
  });

  it('omits filters that are absent', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
  });

  it('builds the persist payload from the domain body', () => {
    expect(
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 123.45,
        status: TransactionStatusMap.PENDING,
        direction: TransactionDirectionMap.OUT,
        account: { id: 'account-1' },
        credit_card: { id: 'card-1' },
        subcategory: { id: 'sub-1' },
        expected_on: '2026-11-10',
        settled_on: '2026-11-12',
      }),
    ).toEqual({
      name: 'Mercado',
      value: 123.45,
      status: TransactionStatusMap.PENDING,
      direction: TransactionDirectionMap.OUT,
      account_id: 'account-1',
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
      expected_on: '2026-11-10',
      settled_on: '2026-11-12',
    });
  });

  it('drops the optional nested ids when they are absent', () => {
    const body = apiInternals().toPersistApiData({
      name: 'Mercado',
      value: 1,
      direction: TransactionDirectionMap.OUT,
      account: { id: 'account-1' },
      expected_on: '2026-11-10',
    });

    expect(body).not.toHaveProperty('credit_card_id');
    expect(body).not.toHaveProperty('subcategory_id');
  });

  it('rejects a missing name', () => {
    expect(() =>
      apiInternals().toPersistApiData({ value: 1, account: { id: 'a' }, direction: 'OUT', expected_on: '2026-11-10' }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects an unsupported direction', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        direction: 'SIDEWAYS',
        account: { id: 'a' },
        expected_on: '2026-11-10',
      }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects an account without a valid id', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        direction: 'OUT',
        account: { id: '' },
        expected_on: '2026-11-10',
      }),
    ).toThrow(ServiceValidationError);
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        direction: 'OUT',
        account: 'account-1',
        expected_on: '2026-11-10',
      }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects a non numeric value', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 'muito',
        direction: 'OUT',
        account: { id: 'a' },
        expected_on: '2026-11-10',
      }),
    ).toThrow(ServiceValidationError);
  });

  it('keeps the note when it is provided', () => {
    const body = apiInternals().toPersistApiData({
      name: 'Mercado',
      note: 'Compra do mês',
      value: 1,
      direction: TransactionDirectionMap.OUT,
      account: { id: 'a' },
      expected_on: '2026-11-10',
    });

    expect(body.note).toBe('Compra do mês');
  });

  it('rejects an unsupported status', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        status: 'ARCHIVED',
        direction: 'OUT',
        account: { id: 'a' },
        expected_on: '2026-11-10',
      }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects a nested resource that is not an object', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        direction: 'OUT',
        account: { id: 'a' },
        credit_card: 'card-1',
        expected_on: '2026-11-10',
      }),
    ).toThrow('credit_card must be an object.');
  });

  it('rejects a nested resource without a valid id', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Mercado',
        value: 1,
        direction: 'OUT',
        account: { id: 'a' },
        subcategory: { id: '  ' },
        expected_on: '2026-11-10',
      }),
    ).toThrow('subcategory.id must be a non-empty string.');
  });

  it('accepts a null nested resource as absent', () => {
    const body = apiInternals().toPersistApiData({
      name: 'Mercado',
      value: 1,
      direction: 'OUT',
      account: { id: 'a' },
      credit_card: null,
      expected_on: '2026-11-10',
    });

    expect(body).not.toHaveProperty('credit_card_id');
  });
});

describe('Transaction BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps every camelCase filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        page: '2',
        limit: '10',
        order_by: 'name',
        clean_cache: 'true',
        with_deleted: 'false',
        name: 'Mercado',
        status: TransactionStatusMap.PENDING,
        direction: TransactionDirectionMap.OUT,
      }),
    ).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: 'true',
      with_deleted: 'false',
      name: 'Mercado',
      status: TransactionStatusMap.PENDING,
      direction: TransactionDirectionMap.OUT,
    });
  });

  it('serialises dates as date-only and flattens the nested ids', () => {
    expect(
      bffInternals().toPersist({
        name: 'Mercado',
        value: 10,
        direction: TransactionDirectionMap.OUT,
        account,
        expected_on: expectedOn,
        settled_on: new Date('2026-11-12T00:00:00.000Z'),
      }),
    ).toMatchObject({
      name: 'Mercado',
      value: 10,
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      settled_on: '2026-11-12',
      account: { id: 'account-1' },
    });
  });

  it('revives the dates of the serialised domain payload', () => {
    const payload = {
      ...transactionProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      expected_on: expectedOn.toISOString(),
      createdAt: createdAt.toISOString(),
    } as unknown as Transaction;

    const transaction = bffInternals().toData(payload);

    expect(transaction.expected_on).toBeInstanceOf(Date);
    expect(transaction.expected_on.toISOString()).toBe(expectedOn.toISOString());
    expect(transaction.createdAt).toBeInstanceOf(Date);
    expect(transaction.account.createdAt).toBeInstanceOf(Date);
  });

  it('omits every absent filter', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('drops the optional resources from the persist payload', () => {
    const body = bffInternals().toPersist({
      name: 'Mercado',
      value: 10,
      direction: TransactionDirectionMap.OUT,
      account,
      expected_on: expectedOn,
    });

    expect(body.credit_card).toBeUndefined();
    expect(body.subcategory).toBeUndefined();
    expect(body.receipt_payment).toBeUndefined();
  });

  it('sends only the identifier of each nested resource', () => {
    const body = bffInternals().toPersist({
      name: 'Mercado',
      value: 10,
      direction: TransactionDirectionMap.OUT,
      account,
      credit_card: creditCard,
      subcategory,
      receipt_payment: payment,
      expected_on: expectedOn,
    });

    // A rota lê só o `id`: mandar o domínio inteiro estoura com o stub `{ id }` do form.
    expect(body).toMatchObject({
      account: { id: 'account-1' },
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
    });
    expect(body.account).toEqual({ id: 'account-1' });
  });

  it('accepts the id-only stubs the form hands over', () => {
    const body = bffInternals().toPersist({
      name: 'Mercado',
      value: 10,
      direction: TransactionDirectionMap.OUT,
      account: { id: 'account-1' } as never,
      credit_card: { id: 'card-1' } as never,
      subcategory: { id: 'sub-1' } as never,
      expected_on: expectedOn,
    });

    expect(body).toMatchObject({
      account: { id: 'account-1' },
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
    });
  });

  it('revives the optional nested resources and dates', () => {
    const payload = {
      ...transactionProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      credit_card: { ...creditCard, createdAt: createdAt.toISOString() },
      subcategory: { ...subcategory, created_at: createdAt.toISOString() },
      settled_on: expectedOn.toISOString(),
      expected_on: expectedOn.toISOString(),
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
      deletedAt: createdAt.toISOString(),
    } as unknown as Transaction;

    const transaction = bffInternals().toData(payload);

    expect(transaction.credit_card?.createdAt).toBeInstanceOf(Date);
    expect(transaction.subcategory?.created_at).toBeInstanceOf(Date);
    expect(transaction.settled_on).toBeInstanceOf(Date);
    expect(transaction.updatedAt).toBeInstanceOf(Date);
    expect(transaction.deletedAt).toBeInstanceOf(Date);
  });
});