import { BaseBffService } from '@/src/shared/services';

import { Category } from '../../schemas';

import type { TCategoryFilter, TCategoryPersist, TSubCategoryPersist } from './types';

/**
 * A rota devolve a interface de domínio serializada (snake_case, datas em ISO), como
 * em `account`: a tela só lê `name`, `color`, `icon`, `order` e `is_active`, então não
 * há `Date` para reidratar aqui — quem precisa de `Date` é o `services/api`.
 */
export class CategoryBffService extends BaseBffService<
  Category,
  Omit<TCategoryPersist, 'id'>,
  TCategoryFilter
> {
  constructor() {
    super('categories');
  }

  protected toFilter(filters?: TCategoryFilter): Record<string, unknown> | undefined {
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

  protected toPersist(data: Omit<TCategoryPersist, 'id'>): Record<string, unknown> {
    return {
      name: data.name,
      icon: data.icon,
      color: data.color,
      is_active: data.is_active,
      subcategories: data.subcategories.map((subcategory) => this.toSubcategoryPersist(subcategory)),
    };
  }

  private toSubcategoryPersist(subcategory: TSubCategoryPersist): Record<string, unknown> {
    return {
      ...(subcategory.id ? { id: subcategory.id } : {}),
      name: subcategory.name,
      icon: subcategory.icon,
      color: subcategory.color,
      is_active: subcategory.is_active,
      order: subcategory.order,
    };
  }
}

export const categoryBffService = new CategoryBffService();