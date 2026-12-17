import { DateVO } from '@fintech/shared';

import { TransactionDirectionMap, TransactionStatusMap } from '../transaction/enum';
import { TransactionFrequencyUnitMap, TransactionKindMap } from '../transaction-series/enum';
import { StatementSourceMap } from '../statement/enum';
import { Statement } from '../statement/schemas';
import { transactionSeriesApiDataToDomain } from '../transaction-series/services/api/converter';
import { transactionSeriesBffService } from '../transaction-series/services/bff';
import { scheduledTransactionBffService } from '../scheduled-transaction/services/bff';
import { transactionBffService } from '../transaction/services/bff';
import { statementBffService } from '../statement/services/bff';
import { TransactionSeries } from '../transaction-series/schemas';
import { ScheduledTransaction } from '../scheduled-transaction/schemas';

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

const seriesProps = {
  id: 'series-1',
  kind: TransactionKindMap.CLOSED,
  name: 'Aluguel',
  value: 1500,
  account,
  direction: TransactionDirectionMap.OUT,
  start_date: createdAt,
  frequency_unit: TransactionFrequencyUnitMap.MONTH,
  frequency_interval: 1,
  createdAt,
};

describe('Statement.toInterface with every optional resource', () => {
  it('keeps the card, the subcategory and the series', () => {
    const statement = Statement.tryCreate({
      id: 'statement-1',
      name: 'Mercado',
      value: 50,
      source: StatementSourceMap.SCHEDULED,
      status: TransactionStatusMap.PENDING,
      account,
      direction: TransactionDirectionMap.OUT,
      expected_on: expectedOn,
      credit_card: creditCard,
      subcategory,
      transaction_serie: seriesProps,
    });

    const plain = Statement.toInterface(statement);

    expect(plain.credit_card).toMatchObject({ id: 'card-1', name: 'Cartão' });
    expect(plain.subcategory).toMatchObject({ id: 'sub-1', order: 1 });
    expect(plain.transaction_serie).toMatchObject({ id: 'series-1', name: 'Aluguel' });
  });
});

describe('TransactionSeries schema with the optional resources', () => {
  it('keeps the card and the subcategory through toInterface', () => {
    const series = TransactionSeries.tryCreate({
      ...seriesProps,
      note: 'Todo mês',
      month: 11,
      week_day: 1,
      end_date: expectedOn,
      credit_card: creditCard,
      subcategory,
      day_of_month: 5,
      installments: 3,
      updatedAt: createdAt,
      deletedAt: createdAt,
    });

    expect(TransactionSeries.toInterface(series)).toMatchObject({
      note: 'Todo mês',
      month: 11,
      week_day: 1,
      day_of_month: 5,
      installments: 3,
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
    });
  });
});

describe('ScheduledTransaction schema with the optional resources', () => {
  it('keeps the card and the subcategory through toInterface', () => {
    const occurrence = ScheduledTransaction.tryCreate({
      id: 'occurrence-1',
      name: 'Aluguel',
      value: 1500,
      status: TransactionStatusMap.SETTLED,
      account,
      direction: TransactionDirectionMap.OUT,
      expected_on: expectedOn,
      settled_on: expectedOn,
      occurrence_on: expectedOn,
      occurrence_index: 1,
      credit_card: creditCard,
      subcategory,
      transaction_serie: seriesProps,
      createdAt,
      updatedAt: createdAt,
      deletedAt: createdAt,
    });

    expect(ScheduledTransaction.toInterface(occurrence)).toMatchObject({
      settled_on: expectedOn,
      credit_card: { id: 'card-1' },
      subcategory: { id: 'sub-1' },
    });
  });
});

describe('transactionSeries converters', () => {
  const apiData = {
    id: 'series-1',
    kind: TransactionKindMap.CLOSED,
    name: 'Aluguel',
    note: 'Todo mês',
    value: '1500',
    month: 11,
    account: {
      id: 'account-1',
      type: 'CHECKING' as const,
      name: 'Conta corrente',
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    week_day: 1,
    end_date: '2027-11-10',
    direction: TransactionDirectionMap.OUT,
    start_date: '2026-11-28',
    credit_card: {
      id: 'card-1',
      name: 'Cartão',
      brand: 'VISA' as const,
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
    day_of_month: 5,
    installments: 3,
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-02-01T00:00:00.000Z',
    deleted_at: '2026-03-01T00:00:00.000Z',
  };

  it('maps the optional resources and timestamps', () => {
    const series = transactionSeriesApiDataToDomain(apiData);

    expect(series.credit_card?.id).toBe('card-1');
    expect(series.subcategory?.id).toBe('sub-1');
    expect(series.updatedAt).toBeInstanceOf(Date);
    expect(series.deletedAt).toBeInstanceOf(Date);
  });

  it('drops the optional timestamps when the entity has none', () => {
    const series = transactionSeriesApiDataToDomain({
      ...apiData,
      updated_at: undefined,
      deleted_at: undefined,
    });

    expect(series.updatedAt).toBeUndefined();
    expect(series.deletedAt).toBeUndefined();
  });

  it('leaves the optional resources undefined when the series has none', () => {
    const series = transactionSeriesApiDataToDomain({
      ...apiData,
      credit_card: undefined,
      subcategory: undefined,
      end_date: undefined,
    });

    expect(series.credit_card).toBeUndefined();
    expect(series.subcategory).toBeUndefined();
    expect(series.end_date).toBeUndefined();
  });

  it('round-trips the optional resources through toInterface', () => {
    const plain = TransactionSeries.toInterface(transactionSeriesApiDataToDomain(apiData));

    expect(plain.credit_card).toMatchObject({ id: 'card-1' });
    expect(plain.subcategory).toMatchObject({ id: 'sub-1' });
  });

  it('round-trips a series without the optional resources', () => {
    const plain = TransactionSeries.toInterface(
      transactionSeriesApiDataToDomain({ ...apiData, credit_card: undefined, subcategory: undefined }),
    );

    expect(plain.credit_card).toBeUndefined();
    expect(plain.subcategory).toBeUndefined();
  });
});


describe('BFF services with a partial filter', () => {
  it('keeps every optional filter of the transaction', () => {
    const toFilter = (transactionBffService as unknown as {
      toFilter: (filters: Record<string, unknown>) => Record<string, unknown>;
    }).toFilter.bind(transactionBffService);

    expect(toFilter({ page: '1' })).toEqual({ page: '1' });
  });

  it('keeps every optional filter of the series', () => {
    const toFilter = (transactionSeriesBffService as unknown as {
      toFilter: (filters: Record<string, unknown>) => Record<string, unknown>;
    }).toFilter.bind(transactionSeriesBffService);

    expect(toFilter({ name: 'Aluguel' })).toEqual({ name: 'Aluguel' });
    expect(toFilter({ kind: TransactionKindMap.OPEN })).toEqual({ kind: TransactionKindMap.OPEN });
    expect(toFilter({ direction: TransactionDirectionMap.IN })).toEqual({ direction: TransactionDirectionMap.IN });
    expect(toFilter({ frequency_unit: TransactionFrequencyUnitMap.WEEK })).toEqual({
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
    });
  });

  it('keeps every optional filter of the occurrence', () => {
    const toFilter = (scheduledTransactionBffService as unknown as {
      toFilter: (filters: Record<string, unknown>) => Record<string, unknown>;
    }).toFilter.bind(scheduledTransactionBffService);

    expect(toFilter({ page: '2' })).toEqual({ page: '2' });
    expect(toFilter({ limit: '5' })).toEqual({ limit: '5' });
    expect(toFilter({ order_by: 'name' })).toEqual({ order_by: 'name' });
    expect(toFilter({ clean_cache: 'true' })).toEqual({ clean_cache: 'true' });
    expect(toFilter({ with_deleted: 'false' })).toEqual({ with_deleted: 'false' });
    expect(toFilter({ name: 'Aluguel' })).toEqual({ name: 'Aluguel' });
    expect(toFilter({ transaction_series_id: 'series-1' })).toEqual({ transaction_series_id: 'series-1' });
  });

  it('keeps every optional filter of the statement', () => {
    const toFilter = (statementBffService as unknown as {
      toFilter: (filters: Record<string, unknown>) => Record<string, unknown>;
    }).toFilter.bind(statementBffService);

    const period = { start_date: '2026-11-01', end_date: '2026-11-30' };

    expect(toFilter(period)).toEqual(period);
    expect(toFilter({ ...period, search: 'x' })).toMatchObject({ search: 'x' });
    expect(toFilter({ ...period, status: TransactionStatusMap.PENDING })).toMatchObject({
      status: TransactionStatusMap.PENDING,
    });
    expect(toFilter({ ...period, account_id: 'a' })).toMatchObject({ account_id: 'a' });
    expect(toFilter({ ...period, direction: TransactionDirectionMap.IN })).toMatchObject({
      direction: TransactionDirectionMap.IN,
    });
    expect(toFilter({ ...period, credit_card_id: 'c' })).toMatchObject({ credit_card_id: 'c' });
    expect(toFilter({ ...period, subcategory_id: 's' })).toMatchObject({ subcategory_id: 's' });
  });
});

describe('Statement BFF toData with every optional resource', () => {
  it('revives the nested card, subcategory and series', () => {
    const toData = (statementBffService as unknown as {
      toData: (data: unknown) => Statement;
    }).toData.bind(statementBffService);

    const revived = toData({
      id: 'statement-1',
      name: 'Mercado',
      value: 50,
      source: StatementSourceMap.SCHEDULED,
      status: TransactionStatusMap.PENDING,
      account: { ...account, createdAt: createdAt.toISOString() },
      direction: TransactionDirectionMap.OUT,
      expected_on: expectedOn.toISOString(),
      settled_on: expectedOn.toISOString(),
      occurrence_on: expectedOn.toISOString(),
      credit_card: { ...creditCard, createdAt: createdAt.toISOString() },
      subcategory: { ...subcategory, created_at: createdAt.toISOString() },
      transaction_serie: {
        ...seriesProps,
        account: { ...account, createdAt: createdAt.toISOString() },
        start_date: createdAt.toISOString(),
        createdAt: createdAt.toISOString(),
      },
    });

    expect(revived.credit_card?.createdAt).toBeInstanceOf(Date);
    expect(revived.subcategory?.created_at).toBeInstanceOf(Date);
    expect(revived.settled_on).toBeInstanceOf(Date);
    expect(revived.occurrence_on).toBeInstanceOf(Date);
    expect(revived.transaction_serie?.start_date).toBeInstanceOf(Date);
  });
});

describe('DateVO date-only helper', () => {
  it('formats a date without the time', () => {
    expect(DateVO.format.dateToDateString(createdAt)).toBe('2026-01-01');
  });
});