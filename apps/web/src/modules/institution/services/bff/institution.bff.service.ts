import { BaseBffService } from '@/src/shared/services';

import { Institution } from '../../schemas';
import { TInstitutionFilter, TInstitutionPersist } from './types';

export class InstitutionBffService extends BaseBffService<Institution, Omit<TInstitutionPersist, 'id'>, TInstitutionFilter> {
  constructor() {
    super('institutions');
  }

  protected toFilter(filters?: TInstitutionFilter): Record<string, unknown> | undefined {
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

  protected toPersist({ name }: Omit<TInstitutionPersist, 'id'>): Record<string, unknown> {
    return { name }
  }
}

export const institutionBffService = new InstitutionBffService();