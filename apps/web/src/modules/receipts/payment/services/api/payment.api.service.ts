import { DateVO, HttpClient, Result } from '@fintech/shared';
import type { TBaseFilter } from '@fintech/ui';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { Payment } from '../../schemas';

import { toBeneficiary, toInstitution, toPayer, toReceipt, toSubcategory } from '../../../shared/nested';

import type { TPaymentDashboard } from '../../schemas';
import type {
  PaymentApiData,
  PaymentDashboardApiData,
  PaymentFilterApiData,
} from './types';

/** Só valida formato; a conversão para `Date` acontece no `toData`/`toDashboard`. */
function validateDateString(value: string | undefined, field: string): void {
  if (value === undefined) {
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ServiceValidationError(`${field} must be a date in YYYY-MM-DD format.`);
  }
}

/** O backend serializa todo valor monetário do dashboard como decimal string. */
function toAmount(value: number | string): number {
  const parsed = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid payment dashboard amount: ${value}`);
  }

  return parsed;
}

export class PaymentApiService extends BaseApiService<
  PaymentApiData,
  Payment,
  never
> {
  constructor() {
    /**
     * O backend monta payments sob o router de receipts; o BFF expõe o mesmo
     * recurso ao browser em `/api/payments`.
     */
    super('receipts/payments');
  }

  protected readonly filterFields: ReadonlyArray<string> = [
    'start_date',
    'end_date',
    'payer',
    'subcategory',
    'source_institution',
    'order',
    'order_by',
  ];

  protected toData(data: PaymentApiData): Payment {
    return Payment.tryCreate({
      id: data.id,
      payer: toPayer(data.payer),
      amount: toAmount(data.amount),
      receipt: toReceipt(data.receipt),
      subcategory: toSubcategory(data.subcategory),
      beneficiary: toBeneficiary(data.beneficiary),
      source_institution: toInstitution(data.source_institution),
      destination_institution: data.destination_institution
        ? toInstitution(data.destination_institution)
        : undefined,
      created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      payment_date: DateVO.format.dateStringToDate(data.payment_date) as Date,
      updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
      description: data.description,
    });
  }

  protected toFilterApiData(params: Record<string, string>): PaymentFilterApiData {
    const start_date = this.getFilterField(params, 'start_date');
    const end_date = this.getFilterField(params, 'end_date');
    const payer = this.getFilterField(params, 'payer');
    const subcategory = this.getFilterField(params, 'subcategory');
    const source_institution = this.getFilterField(params, 'source_institution');
    const order = this.getFilterField(params, 'order');
    const order_by = this.getFilterField(params, 'order_by');

    validateDateString(start_date, 'start_date');
    validateDateString(end_date, 'end_date');

    /**
     * `order_by` fica de fora do spread: o `TBaseFilter` o tipa como `string`
     * aberto, e aqui ele é estreitado ao enum de colunas do backend.
     */
    const baseFilters: Omit<Partial<TBaseFilter>, 'order_by'> = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(start_date ? { start_date } : {}),
      ...(end_date ? { end_date } : {}),
      ...(payer ? { payer } : {}),
      ...(subcategory ? { subcategory } : {}),
      ...(source_institution ? { source_institution } : {}),
      ...(order === 'asc' || order === 'desc' ? { order } : {}),
      ...(order_by === 'payment_date' || order_by === 'amount' || order_by === 'created_at'
        ? { order_by }
        : {}),
    };
  }

  /**
   * O dashboard é só leitura e devolve o período inteiro agregado — não é
   * paginado, então não passa pelo `fetchList` do `BaseApiService`.
   */
  public async fetchDashboard(
    token: string,
    params: Record<string, string>,
  ): Promise<Result<TPaymentDashboard>> {
    const response = await HttpClient.get<PaymentDashboardApiData>({
      path: `/${this.path}/dashboard`,
      baseUrl: this.baseUrl,
      config: { params, token },
    });

    if (response.isFailure) {
      return Result.fail(response.error);
    }

    return Result.try(() => this.toDashboard(response.instance));
  }

  private toDashboard(data: PaymentDashboardApiData): TPaymentDashboard {
    return {
      period: {
        start_date: DateVO.format.dateStringToDate(data.period.start_date) as Date,
        end_date: DateVO.format.dateStringToDate(data.period.end_date) as Date,
      },
      summary: {
        total: toAmount(data.summary.total),
        count: data.summary.count,
        average: toAmount(data.summary.average),
        highest: toAmount(data.summary.highest),
      },
      monthly: data.monthly.map((item) => ({
        period: item.period,
        total: toAmount(item.total),
        count: item.count,
      })),
      institutions: data.institutions.map((item) => ({
        institution: item.institution,
        total: toAmount(item.total),
        count: item.count,
      })),
      subcategories: data.subcategories.map((item) => ({
        subcategory_id: item.subcategory_id,
        name: item.name,
        total: toAmount(item.total),
        count: item.count,
      })),
      payers: data.payers.map((item) => ({
        payer_id: item.payer_id,
        name: item.name,
        total: toAmount(item.total),
        count: item.count,
      })),
      beneficiaries: data.beneficiaries.map((item) => ({
        beneficiary_id: item.beneficiary_id,
        name: item.name,
        total: toAmount(item.total),
        count: item.count,
      })),
    };
  }
}

export const paymentApiService = new PaymentApiService();
