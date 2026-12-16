import { HttpClient, Result } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { Payment } from '../../schemas';
import {
  reviveBeneficiary,
  reviveDateOnly,
  reviveInstitution,
  revivePayer,
  reviveReceipt,
  reviveRequiredDateTime,
  reviveSubcategory,
  reviveDateTime,
} from '../../../shared/revive';

import type {
  TPayment,
  TPaymentDashboard,
  TPaymentDashboardParams,
  TPaymentFilter,
} from '../../schemas';

/** A rota devolve o domínio serializado: só as datas precisam ser reidratadas. */
function revivePayment(payment: Payment): Payment {
  return {
    ...payment,
    payment_date: reviveDateOnly(payment.payment_date) as Date,
    created_at: reviveRequiredDateTime(payment.created_at),
    updated_at: reviveDateTime(payment.updated_at),
    payer: revivePayer(payment.payer),
    beneficiary: reviveBeneficiary(payment.beneficiary),
    source_institution: reviveInstitution(payment.source_institution),
    destination_institution: payment.destination_institution
      ? reviveInstitution(payment.destination_institution)
      : undefined,
    subcategory: reviveSubcategory(payment.subcategory),
    receipt: reviveReceipt(payment.receipt),
  };
}

export class PaymentBffService extends BaseBffService<
  Payment,
  never,
  TPaymentFilter
> {
  constructor() {
    super('payments');
  }

  protected toData(data: Payment): Payment {
    return revivePayment(data);
  }

  protected toFilter(filters?: TPaymentFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }

    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
      ...(filters.start_date ? { start_date: filters.start_date } : {}),
      ...(filters.end_date ? { end_date: filters.end_date } : {}),
      ...(filters.payer ? { payer: filters.payer } : {}),
      ...(filters.subcategory ? { subcategory: filters.subcategory } : {}),
      ...(filters.source_institution
        ? { source_institution: filters.source_institution }
        : {}),
      ...(filters.order ? { order: filters.order } : {}),
    };
  }

  /** Agregados de um período; a rota devolve tudo de uma vez, sem paginação. */
  public async fetchDashboard(
    params: TPaymentDashboardParams,
  ): Promise<Result<TPaymentDashboard>> {
    const response = await HttpClient.get<TPaymentDashboard>({
      path: `/${this.path}/dashboard`,
      baseUrl: this.baseUrl,
      config: { params },
    });

    if (response.isFailure) {
      return Result.fail(response.error);
    }

    return Result.try(() => ({
      ...response.instance,
      period: {
        start_date: reviveDateOnly(response.instance.period.start_date) as Date,
        end_date: reviveDateOnly(response.instance.period.end_date) as Date,
      },
    }));
  }
}

export const paymentBffService = new PaymentBffService();

export type { TPayment };
