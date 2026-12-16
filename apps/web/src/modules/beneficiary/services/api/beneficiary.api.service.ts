import { DateVO } from '@fintech/shared';

import { BaseApiService } from '@/src/shared/services';

import { Beneficiary } from '../../schemas';
import { BeneficiaryApiData ,BeneficiaryFilterApiData, BeneficiaryPersistApiData } from './types';

export class BeneficiaryApiService extends BaseApiService<BeneficiaryApiData, Beneficiary, BeneficiaryPersistApiData> {

  constructor() {
    super('beneficiaries');
  }

  protected toData(data: BeneficiaryApiData): Beneficiary {
    return Beneficiary.tryCreate({
      id: data.id,
      name: data.name,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): BeneficiaryFilterApiData {
    const name = this.getFilterField(params, 'name');
    const baseFilters = this.getBaseFilters(params);
    return {
      ...baseFilters,
      ...(name ? { name } : {}),
    }
  }

  protected toPersistApiData(body: Record<string, unknown>): BeneficiaryPersistApiData {
    const name = this.requiredString(body, 'name');
    return {
      name
    };
  }
}

export const beneficiaryApiService = new BeneficiaryApiService();