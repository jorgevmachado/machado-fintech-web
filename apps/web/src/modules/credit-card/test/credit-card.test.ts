import { ServiceValidationError } from '@/src/shared/services';

import { CreditCardBrandLabels, CreditCardBrandsList, CreditCardBrandsMap } from '../enum';
import { CreditCard } from '../schemas';
import { creditCardApiService } from '../services/api';
import { creditCardBffService } from '../services/bff';
import type { CreditCardApiData } from '../services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const cardProps = {
  id: 'card-1',
  icon: 'credit-card',
  name: 'Cartão',
  brand: CreditCardBrandsMap.VISA,
  limit: 1500.5,
  color: '#6366f1',
  dueDay: 15,
  isActive: true,
  closingDay: 5,
  description: 'Principal',
  lastFourDigits: '1234',
  createdAt,
};

const apiData: CreditCardApiData = {
  id: 'card-1',
  icon: 'credit-card',
  name: 'Cartão',
  brand: CreditCardBrandsMap.VISA,
  limit: '1500.50',
  color: '#6366f1',
  due_day: 15,
  is_active: true,
  closing_day: 5,
  description: 'Principal',
  last_four_digits: '1234',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

function apiInternals() {
  return creditCardApiService as unknown as {
    toData: (data: CreditCardApiData) => CreditCard;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function bffInternals() {
  return creditCardBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe('CreditCard schema', () => {
  it('creates the entity with every field', () => {
    expect(CreditCard.tryCreate(cardProps)).toMatchObject(cardProps);
  });

  it('rejects invalid dates', () => {
    expect(() => CreditCard.tryCreate({ ...cardProps, createdAt: new Date('invalid') }))
      .toThrow('Invalid credit card created_at');
    expect(() => CreditCard.tryCreate({ ...cardProps, updatedAt: new Date('invalid') }))
      .toThrow('Invalid credit card updated_at');
    expect(() => CreditCard.tryCreate({ ...cardProps, deletedAt: new Date('invalid') }))
      .toThrow('Invalid credit card deleted_at');
  });

  it('converts the entity back into a plain object', () => {
    expect(CreditCard.toInterface(CreditCard.tryCreate(cardProps))).toEqual(cardProps);
  });

  it('exposes the brand labels for the form select', () => {
    expect(CreditCard.brands).toEqual(
      CreditCardBrandsList.map((brand) => brand[0] + brand.slice(1).toLowerCase()),
    );
  });
});

describe('CreditCard enum', () => {
  it('has a label for every brand', () => {
    expect(Object.keys(CreditCardBrandLabels)).toEqual(
      expect.arrayContaining(CreditCardBrandsList),
    );
  });
});

describe('CreditCard API service', () => {
  it('maps the payload, converting the decimal limit string into a number', () => {
    const card = apiInternals().toData(apiData);

    expect(card).toMatchObject({
      id: 'card-1',
      brand: CreditCardBrandsMap.VISA,
      limit: 1500.5,
      dueDay: 15,
      closingDay: 5,
      isActive: true,
      lastFourDigits: '1234',
      createdAt,
    });
    expect(card.updatedAt).toEqual(new Date('2026-02-01T00:00:00.000Z'));
  });

  it.each([null, undefined, ''])('treats a missing limit (%s) as absent', (limit) => {
    expect(apiInternals().toData({ ...apiData, limit }).limit).toBeUndefined();
  });

  it('rejects a non-finite limit', () => {
    expect(() => apiInternals().toData({ ...apiData, limit: 'abc' }))
      .toThrow(ServiceValidationError);
  });

  it('forwards every declared filter', () => {
    expect(
      apiInternals().toFilterApiData({
        name: 'Cartão',
        brand: CreditCardBrandsMap.VISA,
        isActive: 'true',
        page: '2',
      }),
    ).toEqual({
      page: '2',
      limit: '12',
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      is_active: true,
    });
  });

  it('omits absent filters and maps isActive false', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
    expect(apiInternals().toFilterApiData({ isActive: 'false' })).toEqual({ is_active: false });
  });

  it('builds the persist payload with every provided field', () => {
    expect(
      apiInternals().toPersistApiData({
        icon: 'credit-card',
        name: 'Cartão',
        brand: CreditCardBrandsMap.ELO,
        limit: 200,
        color: '#000',
        due_day: 10,
        is_active: false,
        closing_day: 3,
        description: 'Desc',
        last_four_digits: '9999',
      }),
    ).toEqual({
      icon: 'credit-card',
      name: 'Cartão',
      brand: CreditCardBrandsMap.ELO,
      limit: 200,
      color: '#000',
      due_day: 10,
      is_active: false,
      closing_day: 3,
      description: 'Desc',
      last_four_digits: '9999',
    });
  });

  it('defaults is_active to true and drops an absent limit', () => {
    expect(
      apiInternals().toPersistApiData({
        name: 'Cartão',
        brand: CreditCardBrandsMap.VISA,
        due_day: 10,
        closing_day: 3,
      }),
    ).toEqual({
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      due_day: 10,
      is_active: true,
      closing_day: 3,
    });
  });

  it('rejects an unsupported brand', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Cartão',
        brand: 'HIPERCARD_PLUS',
        due_day: 10,
        closing_day: 3,
      }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects a non-finite limit', () => {
    expect(() =>
      apiInternals().toPersistApiData({
        name: 'Cartão',
        brand: CreditCardBrandsMap.VISA,
        limit: 'abc',
        due_day: 10,
        closing_day: 3,
      }),
    ).toThrow(ServiceValidationError);
  });

  it('rejects non-integer day fields', () => {
    const base = {
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      due_day: 10,
      closing_day: 3,
    };

    expect(() => apiInternals().toPersistApiData({ ...base, due_day: '10.5' }))
      .toThrow(ServiceValidationError);
    expect(() => apiInternals().toPersistApiData({ ...base, closing_day: 'x' }))
      .toThrow(ServiceValidationError);
  });
});

describe('CreditCard BFF service', () => {
  it('returns undefined when no filter is given', () => {
    expect(bffInternals().toFilter()).toBeUndefined();
  });

  it('maps every camelCase filter into the API naming', () => {
    expect(
      bffInternals().toFilter({
        page: '2',
        limit: '10',
        order_by: 'name',
        clean_cache: true,
        with_deleted: true,
        name: 'Cartão',
        brand: CreditCardBrandsMap.VISA,
        isActive: true,
      }),
    ).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      is_active: true,
    });
  });

  it('keeps isActive false instead of dropping it', () => {
    expect(bffInternals().toFilter({ isActive: false })).toEqual({ is_active: false });
  });

  it('drops an explicit with_deleted: false', () => {
    expect(bffInternals().toFilter({ with_deleted: false })).toEqual({});
  });

  it('returns an empty object when no filter is set', () => {
    expect(bffInternals().toFilter({})).toEqual({});
  });

  it('maps the persist payload into the API naming', () => {
    expect(
      bffInternals().toPersist({
        icon: 'credit-card',
        name: 'Cartão',
        brand: CreditCardBrandsMap.VISA,
        limit: 100,
        color: '#000',
        dueDay: 10,
        isActive: true,
        closingDay: 3,
        description: 'Desc',
        lastFourDigits: '1234',
      }),
    ).toEqual({
      icon: 'credit-card',
      name: 'Cartão',
      brand: CreditCardBrandsMap.VISA,
      limit: 100,
      color: '#000',
      due_day: 10,
      is_active: true,
      closing_day: 3,
      description: 'Desc',
      last_four_digits: '1234',
    });
  });
});