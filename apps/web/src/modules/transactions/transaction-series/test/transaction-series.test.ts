import { ServiceValidationError } from '@/src/shared/services';

import { TransactionDirectionMap } from '../../transaction/enum';
import {
  TransactionFrequencyUnitList,
  TransactionFrequencyUnitMap,
  TransactionKindList,
  TransactionKindMap,
} from '../enum';
import { TransactionSeries } from '../schemas';
import { transactionSeriesApiService } from '../services/api';
import { transactionSeriesBffService } from '../services/bff';

import type { TransactionSeriesApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const startDate = new Date('2026-11-28T00:00:00.000Z');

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

const seriesProps = {
  id: 'series-1',
  kind: TransactionKindMap.CLOSED,
  name: 'Aluguel',
  value: 1500,
  account,
  direction: TransactionDirectionMap.OUT,
  start_date: startDate,
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
  day_of_month: 5,
  installments: 3,
  createdAt,
};

const apiData: TransactionSeriesApiData = {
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
  day_of_month: 5,
  installments: 3,
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
  created_at: '2026-01-01T00:00:00.000Z',
};

function apiInternals() {
  return transactionSeriesApiService as unknown as {
    toData: (data: TransactionSeriesApiData) => TransactionSeries;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return transactionSeriesBffService as unknown as {
    toData: (data: TransactionSeries) => TransactionSeries;
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

const validBody = {
  kind: TransactionKindMap.CLOSED,
  name: 'Aluguel',
  value: 1500,
  direction: TransactionDirectionMap.OUT,
  account: { id: 'account-1' },
  start_date: '2026-11-28',
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
};

describe('TransactionSeries enum', () => {
  it('lists every supported kind and frequency unit', () => {
    expect(TransactionKindList).toEqual(Object.values(TransactionKindMap));
    expect(TransactionFrequencyUnitList).toEqual(Object.values(TransactionFrequencyUnitMap));
  });
});

describe('TransactionSeries schema', () => {
  it('creates the entity with every field', () => {
    const series = TransactionSeries.tryCreate(seriesProps);

    expect(series).toMatchObject({
      id: 'series-1',
      kind: TransactionKindMap.CLOSED,
      name: 'Aluguel',
      value: 1500,
      start_date: startDate,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
      frequency_interval: 1,
      installments: 3,
    });
  });

  it('rejects an invalid created_at', () => {
    expect(() => TransactionSeries.tryCreate({ ...seriesProps, createdAt: new Date('invalid') }))
      .toThrow('Invalid transaction series created_at');
  });

  it('round-trips the entity through toInterface', () => {
    const series = TransactionSeries.tryCreate(seriesProps);

    expect(TransactionSeries.toInterface(series)).toMatchObject({
      id: 'series-1',
      name: 'Aluguel',
      value: 1500,
      start_date: startDate,
    });
  });
});

describe('TransactionSeries API service', () => {
  it('maps the snake_case payload into the camelCase domain', () => {
    const series = apiInternals().toData(apiData);

    expect(series).toMatchObject({
      id: 'series-1',
      name: 'Aluguel',
      value: 1500,
      kind: TransactionKindMap.CLOSED,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
    });
    expect(series.start_date).toEqual(startDate);
  });

  it('forwards every declared filter', () => {
    expect(
      apiInternals().toFilterApiData({
        name: 'Aluguel',
        kind: TransactionKindMap.OPEN,
        direction: TransactionDirectionMap.IN,
        frequency_unit: TransactionFrequencyUnitMap.WEEK,
      }),
    ).toEqual({
      name: 'Aluguel',
      kind: TransactionKindMap.OPEN,
      direction: TransactionDirectionMap.IN,
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
    });
  });

  it('omits filters that are absent', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
  });

  it('builds the persist payload with every provided field', () => {
    expect(
      apiInternals().toPersistApiData({
        ...validBody,
        note: 'Todo mês',
        month: 11,
        week_day: 1,
        end_date: '2027-02-28',
        credit_card: { id: 'card-1' },
        subcategory: { id: 'sub-1' },
        day_of_month: 5,
        installments: 3,
      }),
    ).toEqual({
      kind: TransactionKindMap.CLOSED,
      name: 'Aluguel',
      note: 'Todo mês',
      value: 1500,
      month: 11,
      account_id: 'account-1',
      direction: TransactionDirectionMap.OUT,
      week_day: 1,
      credit_card_id: 'card-1',
      subcategory_id: 'sub-1',
      end_date: '2027-02-28',
      start_date: '2026-11-28',
      day_of_month: 5,
      installments: 3,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
      frequency_interval: 1,
    });
  });

  it('drops the optional fields when they are absent', () => {
    const body = apiInternals().toPersistApiData(validBody);

    expect(body).not.toHaveProperty('credit_card_id');
    expect(body).not.toHaveProperty('subcategory_id');
    expect(body).not.toHaveProperty('end_date');
    expect(body).not.toHaveProperty('note');
  });

  it('rejects an unsupported kind', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, kind: 'LOOP' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects an unsupported direction', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, direction: 'SIDEWAYS' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects an unsupported frequency unit', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, frequency_unit: 'DAY' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects a missing name', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, name: '' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects an account without a valid id', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, account: { id: '' } }))
      .toThrow(ServiceValidationError);
    expect(() => apiInternals().toPersistApiData({ ...validBody, account: null }))
      .toThrow(ServiceValidationError);
  });

  it('rejects a non numeric frequency_interval', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, frequency_interval: '1' }))
      .toThrow(ServiceValidationError);
  });

  it('rejects a nested resource without a valid id', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, credit_card: { id: '' } }))
      .toThrow(ServiceValidationError);
    expect(() => apiInternals().toPersistApiData({ ...validBody, credit_card: 'card-1' }))
      .toThrow(ServiceValidationError);
  });
});

describe('TransactionSeries BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps every camelCase filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        page: '1',
        limit: '10',
        order_by: 'name',
        clean_cache: 'true',
        with_deleted: 'false',
        name: 'Aluguel',
        kind: TransactionKindMap.CLOSED,
        direction: TransactionDirectionMap.OUT,
        frequency_unit: TransactionFrequencyUnitMap.MONTH,
      }),
    ).toEqual({
      page: '1',
      limit: '10',
      order_by: 'name',
      clean_cache: 'true',
      with_deleted: 'false',
      name: 'Aluguel',
      kind: TransactionKindMap.CLOSED,
      direction: TransactionDirectionMap.OUT,
      frequency_unit: TransactionFrequencyUnitMap.MONTH,
    });
  });

  it('serialises the dates as date-only', () => {
    expect(
      bffInternals().toPersist({
        ...seriesProps,
        end_date: new Date('2027-02-28T00:00:00.000Z'),
      }),
    ).toMatchObject({
      start_date: '2026-11-28',
      end_date: '2027-02-28',
      account: { id: 'account-1' },
    });
  });

  it('revives the dates of the serialised domain payload', () => {
    const payload = {
      ...seriesProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      start_date: startDate.toISOString(),
      createdAt: createdAt.toISOString(),
    } as unknown as TransactionSeries;

    const series = bffInternals().toData(payload);

    expect(series.start_date).toBeInstanceOf(Date);
    expect(series.createdAt).toBeInstanceOf(Date);
    expect(series.account.createdAt).toBeInstanceOf(Date);
  });

  it('omits every absent filter', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('drops the optional fields from the persist payload', () => {
    const body = bffInternals().toPersist(seriesProps);

    expect(body.credit_card).toBeUndefined();
    expect(body.subcategory).toBeUndefined();
    expect(body.end_date).toBeUndefined();
  });

  it('serialises the optional resources when they are present', () => {
    const body = bffInternals().toPersist({
      ...seriesProps,
      end_date: new Date('2027-02-28T00:00:00.000Z'),
      credit_card: creditCard,
      subcategory,
    });

    expect(body).toMatchObject({
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
      end_date: '2027-02-28',
    });
  });

  it('revives the optional resources and timestamps', () => {
    const payload = {
      ...seriesProps,
      account: { ...account, createdAt: createdAt.toISOString() },
      start_date: startDate.toISOString(),
      end_date: '2027-02-28',
      credit_card: { ...creditCard, createdAt: createdAt.toISOString() },
      subcategory: { ...subcategory, created_at: createdAt.toISOString() },
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
      deletedAt: createdAt.toISOString(),
    } as unknown as TransactionSeries;

    const series = bffInternals().toData(payload);

    expect(series.end_date).toBeInstanceOf(Date);
    expect(series.credit_card?.createdAt).toBeInstanceOf(Date);
    expect(series.subcategory?.created_at).toBeInstanceOf(Date);
    expect(series.updatedAt).toBeInstanceOf(Date);
    expect(series.deletedAt).toBeInstanceOf(Date);
  });
});