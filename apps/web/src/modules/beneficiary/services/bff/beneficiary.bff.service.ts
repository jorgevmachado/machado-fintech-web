import { BaseBffService } from '@/src/shared/services';

import { Beneficiary } from '../../schemas';
import { TBeneficiaryFilter, TBeneficiaryPersist } from './types';

export class BeneficiaryBffService extends BaseBffService<Beneficiary, Omit<TBeneficiaryPersist, 'id'>, TBeneficiaryFilter> {
  constructor() {
    super('beneficiaries');
  }

  protected toFilter(filters?: TBeneficiaryFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }
    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
      ...(filters.name ? { name: filters.name } : {}),
    };
  }

  protected toPersist({ name }: Omit<TBeneficiaryPersist, 'id'>): Record<string, unknown> {
    return { name }
  }
}

export const beneficiaryBffService = new BeneficiaryBffService();