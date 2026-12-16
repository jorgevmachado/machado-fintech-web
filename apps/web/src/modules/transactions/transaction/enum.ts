export const TransactionStatusMap = {
  PENDING: 'PENDING',
  SETTLED: 'SETTLED',
  CANCELED: 'CANCELED',
} as const;

export type TransactionStatusEnum = typeof TransactionStatusMap[keyof typeof TransactionStatusMap];

export const TransactionStatusList: Array<TransactionStatusEnum> = [
  'PENDING',
  'SETTLED',
  'CANCELED',
];

export const TransactionStatusLabels: Record<TransactionStatusEnum, string> = {
  PENDING: 'transactions.status.pending',
  SETTLED: 'transactions.status.settled',
  CANCELED: 'transactions.status.canceled',
};

export function isTransactionStatus(value: unknown): value is TransactionStatusEnum {
  return (Object.values(TransactionStatusMap) as unknown[]).includes(value);
}

export const TransactionDirectionMap = {
  IN: 'IN',
  OUT: 'OUT',
} as const;

export type TransactionDirectionEnum = typeof TransactionDirectionMap[keyof typeof TransactionDirectionMap];

export const TransactionDirectionList: Array<TransactionDirectionEnum> = ['IN', 'OUT'];

export const TransactionDirectionLabels: Record<TransactionDirectionEnum, string> = {
  IN: 'transactions.direction.in',
  OUT: 'transactions.direction.out',
};

export function isDirection(value: unknown): value is TransactionDirectionEnum {
  return (Object.values(TransactionDirectionMap) as unknown[]).includes(value);
}