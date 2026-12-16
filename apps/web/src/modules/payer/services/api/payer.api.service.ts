import { DateVO } from '@fintech/shared';

import { BaseApiService } from '@/src/shared/services';

import { Payer } from '../../schemas';
import { PayerApiData ,PayerFilterApiData, PayerPersistApiData } from './types';

export class PayerApiService extends BaseApiService<PayerApiData, Payer, PayerPersistApiData> {

  constructor() {
    super('payers');
  }

  protected toData(data: PayerApiData): Payer {
    return Payer.tryCreate({
      id: data.id,
      name: data.name,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): PayerFilterApiData {
    const name = this.getFilterField(params, 'name');
    const baseFilters = this.getBaseFilters(params);
    return {
      ...baseFilters,
      ...(name ? { name } : {}),
    }
  }

  protected toPersistApiData(body: Record<string, unknown>): PayerPersistApiData {
    const name = this.requiredString(body, 'name');
    return {
      name
    };
  }
}

export const payerApiService = new PayerApiService();