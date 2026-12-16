import { ServiceValidationError } from '@/src/shared/services';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../../transaction-series/enum';
import { ScheduledTransaction } from '../schemas';
import { scheduledTransactionApiService } from '../services/api';
import { scheduledTransactionBffService } from '../services/bff';

import type { ScheduledTransactionApiData } from '../services/api/types';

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

const series = {
  id: 'series-1',
  kind: TransactionKindMap.CLOSED,
  name: 'Aluguel',
  value: 1500,
  account,
  direction: TransactionDirectionMap.OUT,
  start_date: new Date('2026-11-28T00:00:00.000Z'),
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
  createdAt,
};

const scheduledProps = {
  id: 'occurrence-1',
  name: 'Aluguel',
  value: 1500,
  status: TransactionStatusMap.PENDING,
  account,
  direction: TransactionDirectionMap.OUT,
  expected_on: expectedOn,
  occurrence_on: expectedOn,
  occurrence_index: 1,
  transaction_serie: series,
  createdAt,
};

const apiData: ScheduledTransactionApiData = {
  id: 'occurrence-1',
  name: 'Aluguel',
  value: '1500',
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
  occurrence_on: '2026-11-10',
  occurrence_index: 1,
  transaction_serie: {
    id: 'series-1',
    kind: TransactionKindMap.CLOSED,
    name: 'Aluguel',
    value: '1500',
    account: {
      id: 'account-1',
      type: 'CHECKING',
      name: 'Conta corrente',
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    direction: TransactionDirectionMap.OUT,
    start_date: '2026-11-28',
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  created_at: '2026-01-01T00:00:00.000Z',
};

const validPersistBody = {
  name: 'Aluguel',
  value: 1500,
  direction: TransactionDirectionMap.OUT,
  account: { id: 'account-1' },
  expected_on: '2026-11-10',
  occurrence_on: '2026-11-10',
  occurrence_index: 1,
};

function apiInternals() {
  return scheduledTransactionApiService as unknown as {
    toData: (data: ScheduledTransactionApiData) => ScheduledTransaction;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return scheduledTransactionBffService as unknown as {
    toData: (data: ScheduledTransaction) => ScheduledTransaction;
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe('ScheduledTransaction schema', () => {
  it('round-trips the entity with the optional resources', () => {
    const plain = ScheduledTransaction.toInterface(
      ScheduledTransaction.tryCreate({
        ...scheduledProps,
        credit_card: creditCard,
        subcategory,
      }),
    );

    expect(plain.credit_card).toMatchObject({ id: 'card-1' });
    expect(plain.subcategory).toMatchObject({ id: 'sub-1' });
  });

  it('round-trips the entity without the optional resources', () => {
    const plain = ScheduledTransaction.toInterface(
      ScheduledTransaction.tryCreate({
        ...scheduledProps,
        credit_card: undefined,
        subcategory: undefined,
        note: undefined,
        settled_on: undefined,
        updatedAt: undefined,
        deletedAt: undefined,
      }),
    );

    expect(plain.credit_card).toBeUndefined();
    expect(plain.subcategory).toBeUndefined();
    expect(plain.note).toBeUndefined();
    expect(plain.settled_on).toBeUndefined();
    expect(plain.updatedAt).toBeUndefined();
    expect(plain.deletedAt).toBeUndefined();
  });

  it('creates the entity with the series nested', () => {
    const occurrence = ScheduledTransaction.tryCreate(scheduledProps);

    expect(occurrence).toMatchObject({
      id: 'occurrence-1',
      occurrence_index: 1,
      status: TransactionStatusMap.PENDING,
    });
    expect(occurrence.transaction_serie.name).toBe('Aluguel');
  });

  it('rejects an invalid created_at', () => {
    expect(() => ScheduledTransaction.tryCreate({ ...scheduledProps, createdAt: new Date('invalid') }))
      .toThrow('Invalid scheduled transaction created_at');
  });

  it('round-trips the entity through toInterface', () => {
    const occurrence = ScheduledTransaction.tryCreate(scheduledProps);

    expect(ScheduledTransaction.toInterface(occurrence)).toMatchObject({
      id: 'occurrence-1',
      occurrence_index: 1,
      transaction_serie: { id: 'series-1' },
    });
  });
});

describe('ScheduledTransaction API service', () => {
  it('maps the nested series and the occurrence dates', () => {
    const occurrence = apiInternals().toData(apiData);

    expect(occurrence).toMatchObject({
      id: 'occurrence-1',
      value: 1500,
      occurrence_index: 1,
    });
    expect(occurrence.expected_on).toEqual(expectedOn);
    expect(occurrence.occurrence_on).toEqual(expectedOn);
    expect(occurrence.transaction_serie.name).toBe('Aluguel');
  });

  it('maps the optional nested resources when they are present', () => {
    const occurrence = apiInternals().toData({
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
    });

    expect(occurrence.credit_card?.id).toBe('card-1');
    expect(occurrence.subcategory?.id).toBe('sub-1');
  });

  it('builds the persist payload with the occurrence anchors', () => {
    expect(apiInternals().toPersistApiData(validPersistBody)).toEqual({
      name: 'Aluguel',
      value: 1500,
      status: TransactionStatusMap.PENDING,
      account_id: 'account-1',
      direction: TransactionDirectionMap.OUT,
      expected_on: '2026-11-10',
      occurrence_on: '2026-11-10',
      occurrence_index: 1,
    });
  });

  it('keeps the optional fields when they are provided', () => {
    expect(
      apiInternals().toPersistApiData({
        ...validPersistBody,
        status: TransactionStatusMap.SETTLED,
        note: 'Pago',
        settled_on: '2026-11-12',
        credit_card: { id: 'card-1' },
        subcategory: { id: 'sub-1' },
      }),
    ).toMatchObject({
      status: TransactionStatusMap.SETTLED,
      note: 'Pago',
      settled_on: '2026-11-12',
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
    });
  });

  it('rejects an unsupported status', () => {
    expect(() => apiInternals().toPersistApiData({ ...validPersistBody, status: 'LOST' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects a missing occurrence anchor', () => {
    const { occurrence_on: occurrenceOn, ...withoutOn } = validPersistBody;

    expect(occurrenceOn).toBeDefined();
    expect(() => apiInternals().toPersistApiData(withoutOn)).toThrow(ServiceValidationError);
    expect(() =>
      apiInternals().toPersistApiData({ ...validPersistBody, occurrence_index: '1' }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects an unsupported direction', () => {
    expect(() =>
      apiInternals().toPersistApiData({ ...validPersistBody, direction: 'SIDEWAYS' }),
    ).toThrow('direction must be a supported transaction direction.');
  });

  it('rejects an account that is not an object', () => {
    expect(() =>
      apiInternals().toPersistApiData({ ...validPersistBody, account: 'account-1' }),
    ).toThrow('account must be an object.');
  });

  it('rejects a nested resource without a valid id', () => {
    expect(() =>
      apiInternals().toPersistApiData({ ...validPersistBody, credit_card: { id: '' } }),
    ).toThrow('credit_card.id must be a non-empty string.');
  });

  it('drops the optional nested ids when they are absent', () => {
    const body = apiInternals().toPersistApiData(validPersistBody);

    expect(body).not.toHaveProperty('credit_card_id');
    expect(body).not.toHaveProperty('subcategory_id');
    expect(body).not.toHaveProperty('note');
  });
});

describe('ScheduledTransaction BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps the series filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        page: '1',
        limit: '10',
        order_by: 'name',
        clean_cache: 'true',
        with_deleted: 'false',
        name: 'Aluguel',
        transaction_series_id: 'series-1',
      }),
    ).toEqual({
      page: '1',
      limit: '10',
      order_by: 'name',
      clean_cache: 'true',
      with_deleted: 'false',
      name: 'Aluguel',
      transaction_series_id: 'series-1',
    });
  });

  it('omits every absent filter', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('serialises every date as date-only', () => {
    expect(
      bffInternals().toPersist({
        ...scheduledProps,
        settled_on: new Date('2026-11-12T00:00:00.000Z'),
      }),
    ).toMatchObject({
      expected_on: '2026-11-10',
      occurrence_on: '2026-11-10',
      settled_on: '2026-11-12',
      occurrence_index: 1,
    });
  });

  it('revives the dates of the serialised domain payload, including the nested series', () => {
    const payload = {
      ...scheduledProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      expected_on: expectedOn.toISOString(),
      occurrence_on: expectedOn.toISOString(),
      settled_on: expectedOn.toISOString(),
      credit_card: { ...creditCard, createdAt: createdAt.toISOString() },
      subcategory: { ...subcategory, created_at: createdAt.toISOString() },
      updatedAt: createdAt.toISOString(),
      deletedAt: createdAt.toISOString(),
      createdAt: createdAt.toISOString(),
      transaction_serie: {
        ...series,
        account: { ...account, createdAt: createdAt.toISOString() },
        start_date: series.start_date.toISOString(),
        createdAt: createdAt.toISOString(),
      },
    } as unknown as ScheduledTransaction;

    const occurrence = bffInternals().toData(payload);

    expect(occurrence.expected_on).toBeInstanceOf(Date);
    expect(occurrence.occurrence_on).toBeInstanceOf(Date);
    expect(occurrence.settled_on).toBeInstanceOf(Date);
    expect(occurrence.credit_card?.createdAt).toBeInstanceOf(Date);
    expect(occurrence.subcategory?.created_at).toBeInstanceOf(Date);
    expect(occurrence.updatedAt).toBeInstanceOf(Date);
    expect(occurrence.deletedAt).toBeInstanceOf(Date);
    expect(occurrence.createdAt).toBeInstanceOf(Date);
    expect(occurrence.account.createdAt).toBeInstanceOf(Date);
    expect(occurrence.transaction_serie.start_date).toBeInstanceOf(Date);
    expect(occurrence.transaction_serie.account.createdAt).toBeInstanceOf(Date);
  });

  it('revives the payload without the optional resources', () => {
    const payload = {
      ...scheduledProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      expected_on: expectedOn.toISOString(),
      occurrence_on: expectedOn.toISOString(),
      createdAt: createdAt.toISOString(),
      transaction_serie: {
        ...series,
        account: { ...account, createdAt: createdAt.toISOString() },
        start_date: series.start_date.toISOString(),
        createdAt: createdAt.toISOString(),
      },
    } as unknown as ScheduledTransaction;

    const occurrence = bffInternals().toData(payload);

    expect(occurrence.credit_card).toBeUndefined();
    expect(occurrence.subcategory).toBeUndefined();
    expect(occurrence.settled_on).toBeUndefined();
  });
});