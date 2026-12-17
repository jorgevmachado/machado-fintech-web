import { DateVO, HttpClient, Result } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { Receipt } from '../../schemas';
import { reviveReceipt } from '../../../shared/revive';

import type {
  TReceiptBatch,
  TReceiptBffFilter,
  TReceiptConfirmConflict,
  TReceiptConfirmOutcome,
  TReceiptConfirmPayload,
  TReceiptConfirmResult,
} from './types';

/** `Date` → `YYYY-MM-DD`; a API não aceita ISO completo nos campos de data. */
function toDateString(value: Date): string | undefined {
  return DateVO.format.dateToDateString(value);
}

/**
 * O `Result.errors` traz o corpo do erro da API. `details` é o envelope do 409;
 * `message` é o motivo real da recusa, que o alerta genérico esconderia.
 */
function firstError(response: Result<unknown>): Record<string, unknown> | undefined {
  const [first] = response.errors as Array<unknown>;

  return first !== null && typeof first === 'object'
    ? first as Record<string, unknown>
    : undefined;
}

const GENERIC_HTTP_MESSAGES = new Set([
  'An unexpected error occurred.',
  'Internal Server Error',
]);

/**
 * Mensagem do backend, ou `undefined` quando ela é genérica demais para ajudar —
 * nesse caso o `executeServiceAlert` cai na chave i18n do módulo.
 */
export function backendErrorMessage(response: Result<unknown>): string | undefined {
  const first = firstError(response);
  const message = typeof first?.['message'] === 'string'
    ? first['message']
    : typeof response.errors?.[0] === 'string'
      ? response.errors[0]
      : undefined;

  if (typeof message !== 'string' || !message.trim()) {
    return undefined;
  }

  return GENERIC_HTTP_MESSAGES.has(message) ? undefined : message;
}

/** O 409 do confirm carrega `details.type` — o discriminante do conflito. */
export function conflictOf(response: Result<unknown>): TReceiptConfirmConflict | undefined {
  const details = firstError(response)?.['details'];
  if (details === null || typeof details !== 'object' || !('type' in details)) {
    return undefined;
  }

  return details as TReceiptConfirmConflict;
}

export class ReceiptBffService extends BaseBffService<
  Receipt,
  Record<string, unknown>,
  TReceiptBffFilter
> {
  constructor() {
    super('receipts');
  }

  protected toData(data: Receipt): Receipt {
    return reviveReceipt(data) as Receipt;
  }

  protected toFilter(filters?: TReceiptBffFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }

    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
    };
  }

  /** `Date` vira `YYYY-MM-DD` no body; o resto passa como veio do formulário. */
  protected toPersist(data: Record<string, unknown>): Record<string, unknown> {
    const due_date = data['due_date'];
    const payment_date = data['payment_date'];

    return {
      ...data,
      ...(due_date instanceof Date ? { due_date: toDateString(due_date) } : {}),
      ...(payment_date instanceof Date ? { payment_date: toDateString(payment_date) } : {}),
    };
  }

  /**
   * Edição da extração: a rota é `PUT /api/receipts` com o `id` no body, então
   * o identificador não vira segmento de URL aqui.
   */
  public async persist(
    data: Record<string, unknown>,
  ): Promise<Result<{ message: string }>> {
    return HttpClient.put<{ message: string }, Record<string, unknown>>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: { body: this.toPersist(data) },
    });
  }

  /**
   * Confirma o recibo. Conflito e falha voltam como desfecho discriminado, não
   * como exceção: o 409 de ocorrência existente é um caminho de decisão.
   */
  public async confirm(payload: TReceiptConfirmPayload): Promise<TReceiptConfirmOutcome> {
    const { id, due_date, payment_date, expected_on, ...rest } = payload;

    const response = await HttpClient.post<TReceiptConfirmResult, Record<string, unknown>>({
      path: `/${this.path}/${id}/confirm`,
      baseUrl: this.baseUrl,
      config: {
        body: {
          ...rest,
          ...(due_date === undefined ? {} : { due_date: toDateString(due_date) }),
          ...(payment_date === undefined ? {} : { payment_date: toDateString(payment_date) }),
          ...(expected_on === undefined ? {} : { expected_on: toDateString(expected_on) }),
        },
      },
    });

    if (response.isOk) {
      return { status: 'confirmed', result: response.instance };
    }

    const conflict = conflictOf(response);
    if (conflict !== undefined) {
      return { status: 'conflict', conflict };
    }

    return { status: 'failed' };
  }

  /** Upload em lote; devolve o resumo do processamento de cada arquivo. */
  public async batchUpload(files: Array<File>): Promise<Result<TReceiptBatch>> {
    if (!files.length) {
      return Result.fail('receipt.batch.no_files');
    }

    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));

    return HttpClient.post<TReceiptBatch, FormData>({
      path: `/${this.path}/batch`,
      baseUrl: this.baseUrl,
      config: { body: formData },
    });
  }
}

export const receiptBffService = new ReceiptBffService();
