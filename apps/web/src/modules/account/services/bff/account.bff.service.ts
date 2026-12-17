import { BaseBffService } from '@/src/shared/services';

import { Account } from '../../schemas';
import { TAccountFilter, TAccountPersist } from './types';

export class AccountBffService extends BaseBffService<Account, Omit<TAccountPersist, 'id'>, TAccountFilter> {
  constructor() {
    super('accounts');
  }

  protected toFilter(filters?: TAccountFilter): Record<string, unknown> | undefined {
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
      ...(filters.agency ? { agency: filters.agency } : {}),
      ...(filters.isActive !== undefined ? { is_active: filters.isActive } : {}),
      ...(filters.accountNumber ? { account_number: filters.accountNumber } : {}),
      ...(filters.financialInstitution ? { financial_institution: filters.financialInstitution } : {}),
    };
  }

  protected toPersist(data: Omit<TAccountPersist, 'id'>): Record<string, unknown> {
    return {
      icon: data?.icon,
      type: data?.type,
      name: data?.name,
      color: data?.color,
      agency: data?.agency,
      is_active: data?.isActive,
      description: data?.description,
      account_number: data?.accountNumber,
      financial_institution: data?.financialInstitution,
    }
  }
}

export const accountBffService = new AccountBffService();