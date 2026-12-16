import { DateVO } from '@fintech/shared';

import { Account } from '@/src/modules/account';
import { CreditCard } from '@/src/modules/credit-card';

import {
  toAccount,
  toAccountApiData,
  toCreditCard,
  toCreditCardApiData,
  toPayment,
  toSubcategory,
  toSubcategoryApiData,
} from '../shared/nested';
import {
  reviveAccount,
  reviveCreditCard,
  reviveDateOnly,
  reviveDateTime,
  reviveRequiredDateTime,
  reviveSeries,
  reviveSubcategory,
} from '../shared/revive';

import type { AccountApiData } from '@/src/modules/account/services/api/types';
import type { CreditCardApiData } from '@/src/modules/credit-card/services/api/types';
import type { TTransactionSeries } from '../transaction-series/schemas';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-02-01T00:00:00.000Z');

const accountApiData: AccountApiData = {
  id: 'account-1',
  icon: 'wallet',
  type: 'CHECKING',
  name: 'Conta corrente',
  color: '#6366f1',
  agency: '0001',
  is_active: true,
  description: 'Principal',
  account_number: '12345-6',
  financial_institution: 'Banco X',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

const creditCardApiData: CreditCardApiData = {
  id: 'card-1',
  icon: 'credit-card',
  name: 'Cartão',
  brand: 'VISA',
  limit: '5000.50',
  color: '#111',
  due_day: 10,
  is_active: true,
  closing_day: 3,
  description: 'Principal',
  last_four_digits: '1234',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

describe('toAccount', () => {
  it('maps the payload into the domain entity', () => {
    const account = toAccount(accountApiData);

    expect(account).toMatchObject({
      id: 'account-1',
      type: 'CHECKING',
      isActive: true,
      accountNumber: '12345-6',
      financialInstitution: 'Banco X',
    });
    expect(account.createdAt).toEqual(createdAt);
    expect(account.updatedAt).toEqual(updatedAt);
    expect(account.deletedAt).toBeUndefined();
  });

  it('round-trips through toAccountApiData', () => {
    const account = Account.tryCreate({
      ...toAccount(accountApiData),
      deletedAt: updatedAt,
    });

    expect(toAccountApiData(account)).toEqual({
      ...accountApiData,
      deleted_at: updatedAt.toISOString(),
    });
  });

  it('drops the optional timestamps when the entity has none', () => {
    const account = Account.tryCreate({ ...toAccount(accountApiData), updatedAt: undefined });

    expect(toAccountApiData(account)).not.toHaveProperty('updated_at');
    expect(toAccountApiData(account)).not.toHaveProperty('deleted_at');
  });
});

describe('toCreditCard', () => {
  it('maps the payload and parses the monetary limit', () => {
    const creditCard = toCreditCard(creditCardApiData);

    expect(creditCard).toMatchObject({
      id: 'card-1',
      brand: 'VISA',
      limit: 5000.5,
      dueDay: 10,
      closingDay: 3,
      lastFourDigits: '1234',
    });
    expect(creditCard.createdAt).toEqual(createdAt);
  });

  it('accepts a numeric limit', () => {
    expect(toCreditCard({ ...creditCardApiData, limit: 10 }).limit).toBe(10);
  });

  it('leaves the limit undefined for an empty or non numeric value', () => {
    expect(toCreditCard({ ...creditCardApiData, limit: '' }).limit).toBeUndefined();
    expect(toCreditCard({ ...creditCardApiData, limit: null }).limit).toBeUndefined();
    expect(toCreditCard({ ...creditCardApiData, limit: undefined }).limit).toBeUndefined();
    expect(toCreditCard({ ...creditCardApiData, limit: 'muito' }).limit).toBeUndefined();
  });

  it('round-trips through toCreditCardApiData', () => {
    const creditCard = CreditCard.tryCreate(toCreditCard(creditCardApiData));

    expect(toCreditCardApiData(creditCard)).toEqual({ ...creditCardApiData, limit: 5000.5 });
  });

  it('drops the optional timestamps when the entity has none', () => {
    const creditCard = CreditCard.tryCreate({
      ...toCreditCard(creditCardApiData),
      updatedAt: undefined,
    });

    expect(toCreditCardApiData(creditCard)).not.toHaveProperty('updated_at');
  });

  it('serialises the optional timestamps when the entity has them', () => {
    const stamped = CreditCard.tryCreate({
      ...toCreditCard(creditCardApiData),
      updatedAt,
      deletedAt: updatedAt,
    });

    expect(toCreditCardApiData(stamped)).toMatchObject({
      updated_at: updatedAt.toISOString(),
      deleted_at: updatedAt.toISOString(),
    });
  });
});

describe('toSubcategory', () => {
  const subcategoryApiData = {
    id: 'sub-1',
    name: 'Mercado',
    order: 1,
    icon: 'cart',
    color: '#000',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  };

  it('maps the payload into the category domain entity', () => {
    const subcategory = toSubcategory(subcategoryApiData);

    expect(subcategory).toMatchObject({ id: 'sub-1', name: 'Mercado', order: 1 });
    expect(subcategory.created_at).toEqual(createdAt);
  });

  it('round-trips through toSubcategoryApiData', () => {
    const subcategory = toSubcategory(subcategoryApiData);

    expect(toSubcategoryApiData(subcategory)).toEqual(subcategoryApiData);
  });

  it('serialises updated_at when the subcategory carries one', () => {
    const stamped = toSubcategory({ ...subcategoryApiData, updated_at: '2026-02-01T00:00:00.000Z' });

    expect(toSubcategoryApiData(stamped)).toMatchObject({
      updated_at: '2026-02-01T00:00:00.000Z',
    });
  });
});

describe('toPayment', () => {
  it('converts the nested receipt payment using the receipts module', () => {
    const payer = { id: 'payer-1', name: 'Payer', created_at: '2026-01-01T00:00:00.000Z' };
    const institution = {
      id: 'institution-1',
      name: 'Banco',
      name_code: 'banco',
      created_at: '2026-01-01T00:00:00.000Z',
    };
    const beneficiary = {
      id: 'beneficiary-1',
      name: 'Beneficiário',
      created_at: '2026-01-01T00:00:00.000Z',
    };
    const subcategory = {
      id: 'sub-1',
      name: 'Mercado',
      order: 1,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
    };
    const apiData = {
      id: 'payment-1',
      amount: '10.50',
      payer,
      receipt: {
        id: 'receipt-1',
        status: 'PROCESSED' as const,
        file_name: 'recibo.pdf',
        file_type: 'application/pdf',
        file_size: '1024',
        created_at: '2026-01-01T00:00:00.000Z',
      },
      subcategory,
      beneficiary,
      payment_date: '2026-01-01',
      source_institution: institution,
      created_at: '2026-01-01T00:00:00.000Z',
    };

    const payment = toPayment(apiData);

    expect(payment).toMatchObject({ id: 'payment-1', amount: 10.5 });
    expect(payment.payment_date).toEqual(createdAt);
    expect(payment.receipt).toMatchObject({ id: 'receipt-1', file_name: 'recibo.pdf' });
  });

  it('keeps an optional destination institution only when the API sends one', () => {
    const base = {
      id: 'payment-2',
      amount: 10.5,
      payer: { id: 'payer-1', name: 'Payer', created_at: '2026-01-01T00:00:00.000Z' },
      receipt: {
        id: 'receipt-1',
        status: 'PROCESSED' as const,
        file_name: 'recibo.pdf',
        file_type: 'application/pdf',
        file_size: '1024',
        created_at: '2026-01-01T00:00:00.000Z',
      },
      subcategory: {
        id: 'sub-1',
        name: 'Mercado',
        order: 1,
        is_active: true,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', created_at: '2026-01-01T00:00:00.000Z' },
      payment_date: '2026-01-01',
      source_institution: {
        id: 'institution-1',
        name: 'Banco',
        name_code: 'banco',
        created_at: '2026-01-01T00:00:00.000Z',
      },
      created_at: '2026-01-01T00:00:00.000Z',
    };

    expect(toPayment({ ...base, amount: '10.50' }).destination_institution).toBeUndefined();
    expect(
      toPayment({ ...base, amount: '10.50', destination_institution: base.source_institution })
        .destination_institution,
    ).toMatchObject({ name_code: 'banco' });
  });
});

describe('reviveDateOnly', () => {
  it('keeps a Date untouched', () => {
    expect(reviveDateOnly(createdAt)).toBe(createdAt);
  });

  it('returns undefined for an absent value', () => {
    expect(reviveDateOnly(undefined)).toBeUndefined();
    expect(reviveDateOnly(null)).toBeUndefined();
    expect(reviveDateOnly('')).toBeUndefined();
  });

  it('parses a date-only string and truncates a timestamp', () => {
    expect(reviveDateOnly('2026-01-01')).toEqual(createdAt);
    expect(reviveDateOnly('2026-01-01T15:30:00.000Z')).toEqual(createdAt);
  });
});

describe('reviveDateTime', () => {
  it('keeps a Date untouched', () => {
    expect(reviveDateTime(createdAt)).toBe(createdAt);
  });

  it('returns undefined for an absent value', () => {
    expect(reviveDateTime(undefined)).toBeUndefined();
    expect(reviveDateTime(null)).toBeUndefined();
    expect(reviveDateTime('')).toBeUndefined();
  });

  it('parses an ISO timestamp', () => {
    expect(reviveDateTime('2026-01-01T00:00:00.000Z')).toEqual(createdAt);
  });

  it('always returns a Date for the required variant', () => {
    expect(reviveRequiredDateTime('2026-01-01T00:00:00.000Z')).toEqual(createdAt);
  });
});

describe('reviveAccount / reviveCreditCard / reviveSubcategory', () => {
  it('revives the camelCase timestamps of the account', () => {
    const account = Account.tryCreate({
      id: 'account-1',
      type: 'CHECKING',
      name: 'Conta',
      isActive: true,
      createdAt,
      updatedAt,
      deletedAt: updatedAt,
    });
    const serialised = {
      ...Account.toInterface(account),
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      deletedAt: updatedAt.toISOString(),
    };

    const revived = reviveAccount(serialised as never);

    expect(revived.createdAt).toBeInstanceOf(Date);
    expect(revived.updatedAt).toBeInstanceOf(Date);
    expect(revived.deletedAt).toBeInstanceOf(Date);
  });

  it('revives the camelCase timestamps of the credit card', () => {
    const creditCard = CreditCard.tryCreate({
      id: 'card-1',
      name: 'Cartão',
      brand: 'VISA',
      dueDay: 10,
      isActive: true,
      closingDay: 3,
      createdAt,
    });
    const serialised = {
      ...CreditCard.toInterface(creditCard),
      createdAt: createdAt.toISOString(),
    };

    expect(reviveCreditCard(serialised as never).createdAt).toBeInstanceOf(Date);
  });

  it('revives the snake_case timestamps of the subcategory', () => {
    const subcategory = toSubcategory({
      id: 'sub-1',
      name: 'Mercado',
      order: 1,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-02-01T00:00:00.000Z',
    });
    const serialised = {
      ...subcategory,
      created_at: subcategory.created_at.toISOString(),
      updated_at: subcategory.updated_at?.toISOString(),
    };

    const revived = reviveSubcategory(serialised as never);

    expect(revived.created_at).toBeInstanceOf(Date);
    expect(revived.updated_at).toBeInstanceOf(Date);
  });
});

describe('reviveSeries', () => {
  const series = {
    id: 'series-1',
    kind: 'CLOSED',
    name: 'Aluguel',
    value: 1500,
    account: Account.toInterface(Account.tryCreate({
      id: 'account-1',
      type: 'CHECKING',
      name: 'Conta',
      isActive: true,
      createdAt,
    })),
    direction: 'OUT',
    start_date: createdAt,
    end_date: undefined,
    credit_card: undefined,
    subcategory: undefined,
    frequency_unit: 'MONTH',
    frequency_interval: 1,
    createdAt,
    updatedAt: undefined,
    deletedAt: undefined,
  } as unknown as TTransactionSeries;

  it('revives every date of the series and of the nested account', () => {
    const serialised = {
      ...series,
      account: { ...series.account, createdAt: createdAt.toISOString() },
      start_date: createdAt.toISOString(),
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      deletedAt: updatedAt.toISOString(),
    } as unknown as TTransactionSeries;

    const revived = reviveSeries(serialised);

    expect(revived.start_date).toBeInstanceOf(Date);
    expect(revived.createdAt).toBeInstanceOf(Date);
    expect(revived.updatedAt).toBeInstanceOf(Date);
    expect(revived.deletedAt).toBeInstanceOf(Date);
    expect(revived.account.createdAt).toBeInstanceOf(Date);
  });

  it('keeps the nested optional resources undefined when absent', () => {
    const revived = reviveSeries(series);

    expect(revived.credit_card).toBeUndefined();
    expect(revived.subcategory).toBeUndefined();
    expect(revived.end_date).toBeUndefined();
  });

  it('revives the nested optional resources when present', () => {
    const revived = reviveSeries({
      ...series,
      credit_card: {
        ...CreditCard.toInterface(CreditCard.tryCreate({
          id: 'card-1',
          name: 'Cartão',
          brand: 'VISA',
          dueDay: 10,
          isActive: true,
          closingDay: 3,
          createdAt,
        })),
        createdAt: createdAt.toISOString(),
      },
      subcategory: {
        ...toSubcategory({ id: 'sub-1', name: 'Mercado', order: 1, is_active: true, created_at: '2026-01-01T00:00:00.000Z' }),
        created_at: createdAt.toISOString(),
      },
    } as unknown as TTransactionSeries);

    expect(revived.credit_card?.createdAt).toBeInstanceOf(Date);
    expect(revived.subcategory?.created_at).toBeInstanceOf(Date);
  });
});

describe('DateVO helpers used by the module', () => {
  it('keeps date-only and timestamp parsing distinct', () => {
    expect(DateVO.format.dateStringToDate('2026-01-01')).toEqual(createdAt);
    expect(DateVO.format.dateTimeStringToDate('2026-01-01T00:00:00.000Z')).toEqual(createdAt);
    expect(DateVO.format.dateToDateString(createdAt)).toBe('2026-01-01');
  });
});