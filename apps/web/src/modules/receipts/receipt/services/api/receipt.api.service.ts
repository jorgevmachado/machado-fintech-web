import { HttpClient, Result } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { Receipt } from '../../schemas';

import { objToReceiptData, receiptApiDataToDomain } from './converter';

import type {
  ReceiptApiData,
  ReceiptBatchApiData,
  ReceiptConfirmApiData,
  ReceiptConfirmResultApiData,
  ReceiptPersistApiData,
} from './types';

/** Número opcional do body; `''` e `null` contam como ausentes. */
function optionalNumber(body: Record<string, unknown>, field: string): number | undefined {
  const value = body[field];
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new ServiceValidationError(`${field} must be a number.`);
  }

  return parsed;
}

function requiredNumber(body: Record<string, unknown>, field: string): number {
  const value = optionalNumber(body, field);
  if (value === undefined) {
    throw new ServiceValidationError(`${field} must be a number.`);
  }

  return value;
}

/** Só valida formato; a conversão para `Date` fica com o consumidor. */
function validateDateString(value: string | undefined, field: string): void {
  if (value === undefined) {
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ServiceValidationError(`${field} must be a date in YYYY-MM-DD format.`);
  }
}

export class ReceiptApiService extends BaseApiService<
  ReceiptApiData,
  Receipt,
  ReceiptPersistApiData
> {
  constructor() {
    super('receipts');
  }

  /**
   * `GET /receipts` não aceita filtro por nome, então a allowlist fica vazia —
   * só os campos genéricos (`page`, `limit`, `order_by`, `clean_cache`) passam.
   */
  protected readonly filterFields: ReadonlyArray<string> = [];

  protected toData(data: ReceiptApiData): Receipt {
    return receiptApiDataToDomain(data);
  }

  protected toFilterApiData(params: Record<string, string>): Record<string, unknown> {
    return this.getBaseFilters(params);
  }

  protected toPersistApiData(
    body: Record<string, unknown>,
    options: { preserveEmpty?: boolean } = {},
  ): ReceiptPersistApiData {
    return this.toPersistFields(body, options);
  }

  /** Campos do recibo em si, já com o body lido — reusado pelo confirm. */
  public toPersistFields(
    body: Record<string, unknown>,
    options: { preserveEmpty?: boolean } = {},
  ): ReceiptPersistApiData {
    const id = this.requiredString(body, 'id');
    const fine = optionalNumber(body, 'fine');
    const payer = this.optionalString(body, 'payer');
    const barcode = this.optionalString(body, 'barcode');

    const due_date = this.optionalString(body, 'due_date', options);
    validateDateString(due_date, 'due_date');

    const subcategory_id = this.requiredString(body, 'subcategory_id');

    const discount = optionalNumber(body, 'discount');
    const interest = optionalNumber(body, 'interest');

    const beneficiary = this.requiredString(body, 'beneficiary');
    const description = this.optionalString(body, 'description');

    const paid_amount = requiredNumber(body, 'paid_amount');

    const payment_date = this.optionalString(body, 'payment_date', options);
    validateDateString(payment_date, 'payment_date');

    const total_charges = optionalNumber(body, 'total_charges');
    const authentication = this.optionalString(body, 'authentication');
    const transaction_id = this.optionalString(body, 'transaction_id');
    const effective_payer = this.optionalString(body, 'effective_payer');
    const document_amount = optionalNumber(body, 'document_amount');
    const source_institution = this.requiredString(body, 'source_institution');
    const destination_institution = this.optionalString(body, 'destination_institution');

    return {
      id,
      ...(fine === undefined ? {} : { fine }),
      ...(payer === undefined ? {} : { payer }),
      ...(barcode === undefined ? {} : { barcode }),
      ...(due_date === undefined ? {} : { due_date }),
      subcategory_id,
      ...(discount === undefined ? {} : { discount }),
      ...(interest === undefined ? {} : { interest }),
      beneficiary,
      ...(description === undefined ? {} : { description }),
      paid_amount,
      ...(payment_date === undefined ? {} : { payment_date }),
      ...(total_charges === undefined ? {} : { total_charges }),
      ...(authentication === undefined ? {} : { authentication }),
      ...(transaction_id === undefined ? {} : { transaction_id }),
      ...(effective_payer === undefined ? {} : { effective_payer }),
      ...(document_amount === undefined ? {} : { document_amount }),
      source_institution,
      ...(destination_institution === undefined ? {} : { destination_institution }),
    };
  }

  /**
   * Body do confirm: os campos do recibo mais o lançamento.
   *
   * `transaction_kind` é validado aqui porque a API recusa combinações
   * inconsistentes com 422 — recusar antes devolve 400 com a causa ao cliente.
   */
  public toConfirmPersistApiData(body: Record<string, unknown>): ReceiptConfirmApiData {
    const receipt = this.toPersistFields(body);
    const name = this.requiredString(body, 'name');
    const account_id = this.requiredString(body, 'account_id');
    const direction = this.optionalString(body, 'direction');
    const credit_card_id = this.optionalString(body, 'credit_card_id');
    const note = this.optionalString(body, 'note');
    const overwrite = body['overwrite'];

    const expected_on = this.optionalString(body, 'expected_on');
    validateDateString(expected_on, 'expected_on');

    const transaction_kind = this.optionalString(body, 'transaction_kind');
    const installment_index = optionalNumber(body, 'installment_index');
    const installments_total = optionalNumber(body, 'installments_total');
    const frequency_unit = this.optionalString(body, 'frequency_unit');
    const frequency_interval = optionalNumber(body, 'frequency_interval');

    this.validateTransactionKind({
      transaction_kind: transaction_kind ?? 'SIMPLE',
      installment_index,
      installments_total,
      frequency_unit,
      frequency_interval,
    });

    return {
      ...receipt,
      name,
      account_id,
      ...(direction === undefined
        ? {}
        : { direction: direction as ReceiptConfirmApiData['direction'] }),
      ...(credit_card_id === undefined ? {} : { credit_card_id }),
      ...(note === undefined ? {} : { note }),
      ...(typeof overwrite === 'boolean' ? { overwrite } : {}),
      ...(expected_on === undefined ? {} : { expected_on }),
      ...(transaction_kind === undefined
        ? {}
        : { transaction_kind: transaction_kind as ReceiptConfirmApiData['transaction_kind'] }),
      ...(installment_index === undefined ? {} : { installment_index }),
      ...(installments_total === undefined ? {} : { installments_total }),
      ...(frequency_unit === undefined
        ? {}
        : { frequency_unit: frequency_unit as ReceiptConfirmApiData['frequency_unit'] }),
      ...(frequency_interval === undefined ? {} : { frequency_interval }),
    };
  }

  /**
   * Espelha o `model_validator` da API: `INSTALLMENT` e `RECURRING` são mutuamente
   * exclusivos e cada um exige seu próprio conjunto de campos.
   */
  private validateTransactionKind({
    transaction_kind,
    installment_index,
    installments_total,
    frequency_unit,
    frequency_interval,
  }: {
    transaction_kind: string;
    installment_index?: number;
    installments_total?: number;
    frequency_unit?: string;
    frequency_interval?: number;
  }): void {
    const hasInstallment = installment_index !== undefined || installments_total !== undefined;
    const hasFrequency = frequency_unit !== undefined || frequency_interval !== undefined;

    if (transaction_kind === 'INSTALLMENT') {
      if (installment_index === undefined || installments_total === undefined) {
        throw new ServiceValidationError(
          'installment_index and installments_total are required for INSTALLMENT.',
        );
      }
      if (hasFrequency) {
        throw new ServiceValidationError(
          'frequency_unit and frequency_interval are not allowed for INSTALLMENT.',
        );
      }
      if (installment_index < 1) {
        throw new ServiceValidationError('installment_index must be at least 1.');
      }
      if (installments_total < installment_index) {
        throw new ServiceValidationError(
          'installments_total must be greater than or equal to installment_index.',
        );
      }
      return;
    }

    if (transaction_kind === 'RECURRING') {
      if (frequency_unit === undefined || frequency_interval === undefined) {
        throw new ServiceValidationError(
          'frequency_unit and frequency_interval are required for RECURRING.',
        );
      }
      if (hasInstallment) {
        throw new ServiceValidationError(
          'installment_index and installments_total are not allowed for RECURRING.',
        );
      }
      if (frequency_interval < 1) {
        throw new ServiceValidationError('frequency_interval must be at least 1.');
      }
      return;
    }

    if (hasInstallment || hasFrequency) {
      throw new ServiceValidationError(
        'SIMPLE does not accept installment or frequency fields.',
      );
    }
  }

  /**
   * Envia a confirmação. O 409 de conflito chega no `Result`, não como exceção —
   * quem chama decide se pede consentimento e reenvia com `overwrite: true`.
   */
  public async confirm(
    token: string,
    body: ReceiptConfirmApiData,
  ): Promise<Result<ReceiptConfirmResultApiData>> {
    const { id, ...rest } = body;

    return HttpClient.post<ReceiptConfirmResultApiData, Omit<ReceiptConfirmApiData, 'id'>>({
      path: `/${this.path}/${id}/confirm`,
      baseUrl: this.baseUrl,
      config: { token, body: rest },
    });
  }

  /** Upload em lote: `FormData` com uma ou mais chaves `files`. */
  public async batchUpload(
    token: string,
    formData: FormData,
  ): Promise<Result<ReceiptBatchApiData>> {
    return HttpClient.post<ReceiptBatchApiData, FormData>({
      path: `/${this.path}/batch`,
      baseUrl: this.baseUrl,
      config: { token, body: formData },
    });
  }

  /** Extração crua do formulário (`Record<string, string>`) → `ReceiptData`. */
  public objToReceiptData(data: Record<string, string>) {
    return objToReceiptData(data);
  }

  /**
   * Edição da extração.
   *
   * O `PUT /api/receipts` recebe o `id` no body — o formulário de edição não tem
   * rota por identificador — e é ele que vira o segmento da URL. O campo sai do
   * payload antes do envio: `ReceiptUpdateSchema` não o declara.
   */
  public async persist(
    token: string,
    body: Record<string, unknown>,
  ): Promise<Result<{ message: string }>> {
    const { id, ...rest } = this.toPersistFields(this.mapEmptyStringsToNull(body));

    return HttpClient.put<{ message: string }, Omit<ReceiptPersistApiData, 'id'>>({
      path: `/${this.path}/${id}`,
      baseUrl: this.baseUrl,
      config: { token, body: rest },
    });
  }
}

export const receiptApiService = new ReceiptApiService();
