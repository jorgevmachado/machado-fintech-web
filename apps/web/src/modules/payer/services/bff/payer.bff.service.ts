import { BaseBffService } from '@/src/shared/services';

import { Payer } from '../../schemas';
import { TPayerFilter, TPayerPersist } from './types';

export class PayerBffService extends BaseBffService<Payer, Omit<TPayerPersist, 'id'>, TPayerFilter> {
  constructor() {
    super('payers');
  }

  protected toFilter(filters?: TPayerFilter): Record<string, unknown> | undefined {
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

  protected toPersist({ name }: Omit<TPayerPersist, 'id'>): Record<string, unknown> {
    return { name }
  }
}

export const payerBffService = new PayerBffService();