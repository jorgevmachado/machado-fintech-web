export const TransactionKindMap = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;

export type TransactionKindEnum = typeof TransactionKindMap[keyof typeof TransactionKindMap];

export const TransactionKindList: Array<TransactionKindEnum> = ['OPEN', 'CLOSED'];

export const TransactionKindLabels: Record<TransactionKindEnum, string> = {
  OPEN: 'transactions.series.kind.open',
  CLOSED: 'transactions.series.kind.closed',
};

export const TransactionFrequencyUnitMap = {
  WEEK: 'WEEK',
  MONTH: 'MONTH',
  YEAR: 'YEAR',
} as const;

export type TransactionFrequencyUnitEnum = typeof TransactionFrequencyUnitMap[keyof typeof TransactionFrequencyUnitMap];

export const TransactionFrequencyUnitList: Array<TransactionFrequencyUnitEnum> = [
  'WEEK',
  'MONTH',
  'YEAR',
];

export const TransactionFrequencyUnitLabels: Record<TransactionFrequencyUnitEnum, string> = {
  WEEK: 'transactions.series.frequency.week',
  MONTH: 'transactions.series.frequency.month',
  YEAR: 'transactions.series.frequency.year',
};