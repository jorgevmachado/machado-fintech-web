/** Ciclo de vida do recibo depois do upload: o worker de OCR avança o status. */
export const ReceiptProcessingStatusMap = {
  FAILED: 'FAILED',
  RECEIVED: 'RECEIVED',
  PROCESSED: 'PROCESSED',
  PROCESSING: 'PROCESSING',
} as const;

export type ReceiptProcessingStatusEnum =
  typeof ReceiptProcessingStatusMap[keyof typeof ReceiptProcessingStatusMap];

/** Resultado da extração de um campo individual pelo OCR. */
export const ReceiptFieldStatusMap = {
  FOUND: 'FOUND',
  NOT_FOUND: 'NOT_FOUND',
  AMBIGUOUS: 'AMBIGUOUS',
} as const;

export type ReceiptFieldStatusEnum =
  typeof ReceiptFieldStatusMap[keyof typeof ReceiptFieldStatusMap];

/**
 * Tipo de lançamento escolhido na confirmação. Espelha o `transaction_kind` da
 * API: avulso, parcelamento (série fechada) ou recorrência (série aberta).
 */
export const ReceiptTransactionKindMap = {
  SIMPLE: 'SIMPLE',
  INSTALLMENT: 'INSTALLMENT',
  RECURRING: 'RECURRING',
} as const;

export type ReceiptTransactionKindEnum =
  typeof ReceiptTransactionKindMap[keyof typeof ReceiptTransactionKindMap];
