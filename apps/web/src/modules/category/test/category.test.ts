import { DateVO } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import { Category, Subcategory } from '../schemas';
import { categoryApiService } from '../services/api';
import { categoryBffService } from '../services/bff';
import type { CategoryApiData, SubcategoryApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-02-01T00:00:00.000Z');

const subcategoryProps = {
  id: 'subcategory-1',
  name: 'Mercado',
  icon: 'cart',
  color: '#112233',
  is_active: true,
  order: 1,
  created_at: createdAt,
  updated_at: updatedAt,
};

const categoryProps = {
  id: 'category-1',
  name: 'Alimentação',
  icon: 'utensils',
  color: '#6366f1',
  is_active: true,
  subcategories: [subcategoryProps],
  created_at: createdAt,
  updated_at: updatedAt,
};

const subcategoryApiData: SubcategoryApiData = {
  id: 'subcategory-1',
  name: 'Mercado',
  icon: 'cart',
  color: '#112233',
  is_active: true,
  order: 1,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

const apiData: CategoryApiData = {
  id: 'category-1',
  name: 'Alimentação',
  icon: 'utensils',
  color: '#6366f1',
  is_active: true,
  subcategories: [subcategoryApiData],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

function apiInternals() {
  return categoryApiService as unknown as {
    toData: (data: CategoryApiData) => Category;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return categoryBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe('Subcategory schema', () => {
  it('keeps the snake_case domain shape the shared API contract requires', () => {
    const subcategory = Subcategory.tryCreate(subcategoryProps);

    expect(subcategory).toMatchObject(subcategoryProps);
    expect(Subcategory.toInterface(subcategory)).toEqual(subcategoryProps);
  });

  it('accepts a subcategory without optional fields', () => {
    const subcategory = Subcategory.tryCreate({
      id: 'subcategory-1',
      name: 'Mercado',
      is_active: true,
      order: 1,
      created_at: createdAt,
    });

    expect(subcategory.icon).toBeUndefined();
    expect(subcategory.color).toBeUndefined();
    expect(subcategory.updated_at).toBeUndefined();
  });

  it('rejects an invalid created_at', () => {
    expect(() => Subcategory.tryCreate({ ...subcategoryProps, created_at: new Date('invalid') }))
      .toThrow('Invalid subcategory created_at');
  });

  it('rejects an invalid updated_at', () => {
    expect(() => Subcategory.tryCreate({ ...subcategoryProps, updated_at: new Date('invalid') }))
      .toThrow('Invalid subcategory updated_at');
  });
});

describe('Category schema', () => {
  it('creates the entity with its subcategories', () => {
    const category = Category.tryCreate(categoryProps);

    expect(category).toMatchObject({ id: 'category-1', name: 'Alimentação' });
    expect(category.subcategories[0]).toBeInstanceOf(Subcategory);
    expect(Category.toInterface(category)).toEqual(categoryProps);
  });

  it('rejects an invalid created_at', () => {
    expect(() => Category.tryCreate({ ...categoryProps, created_at: new Date('invalid') }))
      .toThrow('Invalid category created_at');
  });

  it('rejects an invalid updated_at', () => {
    expect(() => Category.tryCreate({ ...categoryProps, updated_at: new Date('invalid') }))
      .toThrow('Invalid category updated_at');
  });

  it('rejects a category whose subcategory carries an invalid date', () => {
    expect(() => Category.tryCreate({
      ...categoryProps,
      subcategories: [{ ...subcategoryProps, created_at: new Date('invalid') }],
    })).toThrow('Invalid subcategory created_at');
  });
});

describe('Category API service', () => {
  it('maps the snake_case payload into the domain, dates included', () => {
    const category = apiInternals().toData(apiData);

    expect(category.created_at).toEqual(createdAt);
    expect(category.updated_at).toEqual(updatedAt);
    expect(category.subcategories[0]).toMatchObject({
      id: 'subcategory-1',
      order: 1,
      created_at: createdAt,
      updated_at: updatedAt,
    });
  });

  it('maps absent nullable fields to undefined', () => {
    const category = apiInternals().toData({
      ...apiData,
      icon: null,
      color: null,
      updated_at: null,
      subcategories: [{ ...subcategoryApiData, icon: null, color: null, updated_at: null }],
    });

    expect(category.icon).toBeUndefined();
    expect(category.color).toBeUndefined();
    expect(category.updated_at).toBeUndefined();
    expect(category.subcategories[0]?.icon).toBeUndefined();
    expect(category.subcategories[0]?.color).toBeUndefined();
    expect(category.subcategories[0]?.updated_at).toBeUndefined();
  });

  it('rejects an invalid created_at', () => {
    expect(() => apiInternals().toData({ ...apiData, created_at: 'nope' }))
      .toThrow('Invalid category created_at');
  });

  it('forwards the name filter alongside the base filters', () => {
    expect(apiInternals().toFilterApiData({ name: 'Ali', page: '2' })).toEqual({
      page: '2',
      limit: '12',
      name: 'Ali',
    });
  });

  it('omits the name filter when it is absent', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
  });

  it('builds the persist payload from a full body', () => {
    expect(apiInternals().toPersistApiData({
      name: 'Alimentação',
      icon: 'utensils',
      color: '#6366f1',
      is_active: false,
      subcategories: [{
        id: 'subcategory-1',
        name: 'Mercado',
        icon: 'cart',
        color: '#112233',
        is_active: true,
        order: 1,
      }],
    })).toEqual({
      name: 'Alimentação',
      icon: 'utensils',
      color: '#6366f1',
      is_active: false,
      subcategories: [{
        id: 'subcategory-1',
        name: 'Mercado',
        icon: 'cart',
        color: '#112233',
        is_active: true,
        order: 1,
      }],
    });
  });

  it('defaults is_active to true and drops absent optional fields', () => {
    expect(apiInternals().toPersistApiData({
      name: 'Alimentação',
      subcategories: [{ name: 'Mercado', order: 1 }],
    })).toEqual({
      name: 'Alimentação',
      is_active: true,
      subcategories: [{ name: 'Mercado', is_active: true, order: 1 }],
    });
  });

  it('propagates null so the PUT can clear color and icon', () => {
    expect(apiInternals().toPersistApiData({
      name: 'Alimentação',
      icon: null,
      color: null,
      subcategories: [{ name: 'Mercado', icon: null, color: null, order: 1 }],
    })).toEqual({
      name: 'Alimentação',
      icon: null,
      color: null,
      is_active: true,
      subcategories: [{ name: 'Mercado', icon: null, color: null, is_active: true, order: 1 }],
    });
  });

  it('turns an empty color and icon into null, including inside the subcategories', () => {
    // `mapEmptyStringsToNull` do BaseApiService só percorre o body raiz; sem esta
    // normalização a subcategoria chegaria com `''` e o backend responderia 422
    // (o pattern do hex não casa com string vazia).
    expect(apiInternals().toPersistApiData({
      name: 'Alimentação',
      icon: '',
      color: '',
      subcategories: [{ name: 'Mercado', icon: '', color: '', order: 1 }],
    })).toEqual({
      name: 'Alimentação',
      icon: null,
      color: null,
      is_active: true,
      subcategories: [{ name: 'Mercado', icon: null, color: null, is_active: true, order: 1 }],
    });
  });

  it('rejects a missing name', () => {
    expect(() => apiInternals().toPersistApiData({ subcategories: [{ name: 'Mercado', order: 1 }] }))
      .toThrow(ServiceValidationError);
  });

  it('rejects a non-string color', () => {
    expect(() => apiInternals().toPersistApiData({
      name: 'Alimentação',
      color: 42,
      subcategories: [{ name: 'Mercado', order: 1 }],
    })).toThrow('color must be a string.');
  });

  it('rejects a non-string subcategory icon', () => {
    expect(() => apiInternals().toPersistApiData({
      name: 'Alimentação',
      subcategories: [{ name: 'Mercado', icon: 42, order: 1 }],
    })).toThrow('icon must be a string.');
  });

  it.each([
    ['a missing list', undefined, 'subcategories must be a non-empty array.'],
    ['an empty list', [], 'subcategories must be a non-empty array.'],
    ['a non-array value', 'nope', 'subcategories must be a non-empty array.'],
  ])('rejects %s of subcategories', (_label, subcategories, message) => {
    expect(() => apiInternals().toPersistApiData({ name: 'Alimentação', subcategories }))
      .toThrow(message);
  });

  it.each([
    ['a primitive entry', 'nope', 'subcategories[0] must be an object.'],
    ['a null entry', null, 'subcategories[0] must be an object.'],
    ['an array entry', [], 'subcategories[0] must be an object.'],
  ])('rejects %s', (_label, entry, message) => {
    expect(() => apiInternals().toPersistApiData({ name: 'Alimentação', subcategories: [entry] }))
      .toThrow(message);
  });

  it.each([
    ['a missing order', undefined],
    ['a zero order', 0],
    ['a fractional order', 1.5],
    ['a string order', '1'],
  ])('rejects a subcategory with %s', (_label, order) => {
    expect(() => apiInternals().toPersistApiData({
      name: 'Alimentação',
      subcategories: [{ name: 'Mercado', order }],
    })).toThrow('subcategories[0].order must be a positive integer.');
  });

  it('rejects a subcategory without a name', () => {
    expect(() => apiInternals().toPersistApiData({
      name: 'Alimentação',
      subcategories: [{ order: 1 }],
    })).toThrow(ServiceValidationError);
  });
});

describe('Category BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('returns an empty object when the filter carries nothing', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('forwards every declared filter', () => {
    expect(bffInternals().toFilter({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Ali',
    })).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Ali',
    });
  });

  it('serialises the nested subcategories keeping the identifiers of the existing ones', () => {
    expect(bffInternals().toPersist({
      name: 'Alimentação',
      icon: 'utensils',
      color: '#6366f1',
      is_active: true,
      subcategories: [
        { id: 'subcategory-1', name: 'Mercado', icon: 'cart', color: '#112233', is_active: true, order: 1 },
        { name: 'Feira', icon: '', color: '', is_active: false, order: 2 },
      ],
    })).toEqual({
      name: 'Alimentação',
      icon: 'utensils',
      color: '#6366f1',
      is_active: true,
      subcategories: [
        { id: 'subcategory-1', name: 'Mercado', icon: 'cart', color: '#112233', is_active: true, order: 1 },
        { name: 'Feira', icon: '', color: '', is_active: false, order: 2 },
      ],
    });
  });
});

describe('DateVO conversion', () => {
  it('turns an ISO string into a Date', () => {
    expect(DateVO.format.dateTimeStringToDate('2026-01-01T00:00:00.000Z')).toEqual(createdAt);
  });
});