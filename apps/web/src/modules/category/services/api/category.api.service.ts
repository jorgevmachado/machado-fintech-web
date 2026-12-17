import { DateVO } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { Category } from '../../schemas';

import type {
  CategoryApiData,
  CategoryFilterApiData,
  CategoryPersistApiData,
  SubcategoryApiData,
  SubcategoryPersistApiData,
} from './types';

export class CategoryApiService extends BaseApiService<
  CategoryApiData,
  Category,
  CategoryPersistApiData
> {
  /** Sem a allowlist, `GET /api/categories?name=x` morre em 500 no parser do BaseApiService. */
  protected readonly filterFields = ['name'];

  constructor() {
    super('categories');
  }

  protected toData(data: CategoryApiData): Category {
    return Category.tryCreate({
      id: data.id,
      name: data.name,
      icon: data.icon ?? undefined,
      color: data.color ?? undefined,
      is_active: data.is_active,
      subcategories: data.subcategories.map((subcategory) => this.toSubcategoryData(subcategory)),
      created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
    });
  }

  private toSubcategoryData(data: SubcategoryApiData) {
    return {
      id: data.id,
      name: data.name,
      icon: data.icon ?? undefined,
      color: data.color ?? undefined,
      is_active: data.is_active,
      order: data.order,
      created_at: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updated_at: DateVO.format.dateTimeStringToDate(data.updated_at),
    };
  }

  protected toFilterApiData(params: Record<string, string>): CategoryFilterApiData {
    const name = this.getFilterField(params, 'name');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
    };
  }

  protected toPersistApiData(body: Record<string, unknown>): CategoryPersistApiData {
    const name = this.requiredString(body, 'name');
    const icon = this.nullableString(body, 'icon');
    const color = this.nullableString(body, 'color');
    const is_active = body['is_active'] === undefined ? true : Boolean(body['is_active']);

    return {
      name,
      ...(icon === undefined ? {} : { icon }),
      ...(color === undefined ? {} : { color }),
      is_active,
      subcategories: this.toSubcategoriesPersist(body['subcategories']),
    };
  }

  /**
   * `''` significa "apagar o campo" e vira `null` — é o único valor que a API aceita
   * para limpar: o pattern do hex recusa string vazia. O `mapEmptyStringsToNull` do
   * `BaseApiService` já faz isso no body raiz, mas **não desce em arrays**, então as
   * subcategorias chegariam com `''` e o backend responderia 422. Normalizar aqui
   * cobre os dois níveis.
   */
  private nullableString(body: Record<string, unknown>, field: string): string | null | undefined {
    const value = body[field];
    if (value === undefined) {
      return undefined;
    }
    if (value === null || value === '') {
      return null;
    }
    if (typeof value !== 'string') {
      throw new ServiceValidationError(`${field} must be a string.`);
    }

    return value;
  }

  private toSubcategoriesPersist(value: unknown): SubcategoryPersistApiData[] {
    if (!Array.isArray(value) || value.length === 0) {
      throw new ServiceValidationError('subcategories must be a non-empty array.');
    }

    return value.map((entry, index) => this.toSubcategoryPersist(entry, index));
  }

  private toSubcategoryPersist(entry: unknown, index: number): SubcategoryPersistApiData {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new ServiceValidationError(`subcategories[${index}] must be an object.`);
    }

    const body = entry as Record<string, unknown>;
    const id = this.optionalString(body, 'id');
    const name = this.requiredString(body, 'name');
    const icon = this.nullableString(body, 'icon');
    const color = this.nullableString(body, 'color');
    const is_active = body['is_active'] === undefined ? true : Boolean(body['is_active']);
    const order = body['order'];

    if (typeof order !== 'number' || !Number.isSafeInteger(order) || order < 1) {
      throw new ServiceValidationError(`subcategories[${index}].order must be a positive integer.`);
    }

    return {
      ...(id === undefined ? {} : { id }),
      name,
      ...(icon === undefined ? {} : { icon }),
      ...(color === undefined ? {} : { color }),
      is_active,
      order,
    };
  }
}

export const categoryApiService = new CategoryApiService();