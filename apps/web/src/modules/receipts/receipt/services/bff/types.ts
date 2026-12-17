import type { TBaseFilter } from '@fintech/ui';

import type { TPayment } from '../../../payment/schemas';

import type {
  TReceiptBatch,
  TReceiptConfirm,
  TReceiptConfirmConflict,
  TReceiptPersist,
} from '../../schemas';

export type TReceiptBffFilter = TBaseFilter;

/** O `id` é obrigatório na borda: a rota é `POST /receipts/{id}/confirm`. */
export type TReceiptConfirmPayload = TReceiptConfirm & { id: string };

/**
 * Envelope do confirm, já no domínio: o pagamento voltou como `TPayment` e o
 * lançamento criado (quando houve) como os tipos de `transactions`.
 */
export type TReceiptConfirmResult = {
  payment: TPayment;
  transaction?: unknown | null;
  series?: unknown | null;
  occurrence?: unknown | null;
};

/** Conflito não é erro genérico: é um caminho de decisão do usuário. */
export type TReceiptConfirmOutcome =
  | { status: 'confirmed'; result: TReceiptConfirmResult }
  | { status: 'conflict'; conflict: TReceiptConfirmConflict }
  | { status: 'failed' };

export type { TReceiptBatch, TReceiptConfirm, TReceiptConfirmConflict, TReceiptPersist };
