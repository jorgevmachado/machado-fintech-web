import { BaseBffService } from '@/src/shared/services';

import { CreditCard } from '../../schemas';
import { CreditCardBrandsEnum } from '../../enum';

import type { TCreditCardFilter ,TCreditCardPersist } from './types';

export class CreditCardBffService extends BaseBffService<CreditCard, Omit<TCreditCardPersist, 'id'>, TCreditCardFilter> {
  constructor() {
    super('credit-cards');
  }

  protected toFilter(filters?: TCreditCardFilter): Record<string, unknown> | undefined {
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
      ...(filters.brand ? { brand: filters.brand } : {}),
      ...(filters.isActive !== undefined ? { is_active: filters.isActive } : {}),
    };
  }

  protected toPersist(data: Omit<TCreditCardPersist, 'id'>): Record<string, unknown> {
    return {
      icon: data.icon,
      name: data.name,
      brand: data.brand,
      limit: data.limit,
      color: data.color,
      due_day: data.dueDay,
      is_active: data.isActive,
      closing_day: data.closingDay,
      description: data.description,
      last_four_digits: data.lastFourDigits,
    };
  }
}

export const creditCardBffService = new CreditCardBffService();

/** Reexportado para os consumidores que tipam a bandeira pelo caminho do serviço. */
export type { CreditCardBrandsEnum };