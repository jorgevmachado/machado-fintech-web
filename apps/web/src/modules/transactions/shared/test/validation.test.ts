import { ServiceValidationError } from '@/src/shared/services';

import {
  optionalNestedId,
  optionalNumber,
  requiredNestedId,
  requiredNumber,
} from '../validation';

describe('requiredNumber', () => {
  it('returns the number when it is finite', () => {
    expect(requiredNumber({ value: 10 }, 'value')).toBe(10);
  });

  it('rejects a value that is not a number', () => {
    expect(() => requiredNumber({ value: '10' }, 'value'))
      .toThrow('value must be a finite number.');
  });

  it('rejects a missing value', () => {
    expect(() => requiredNumber({}, 'value')).toThrow(ServiceValidationError);
  });

  it('rejects an infinite value', () => {
    expect(() => requiredNumber({ value: Number.POSITIVE_INFINITY }, 'value'))
      .toThrow('value must be a finite number.');
  });
});

describe('optionalNumber', () => {
  it('returns the number when it is finite', () => {
    expect(optionalNumber({ month: 11 }, 'month')).toBe(11);
  });

  it('returns undefined when the field is absent', () => {
    expect(optionalNumber({}, 'month')).toBeUndefined();
  });

  it('returns undefined when the field is null', () => {
    expect(optionalNumber({ month: null }, 'month')).toBeUndefined();
  });

  it('rejects a value that is not a number', () => {
    expect(() => optionalNumber({ month: '11' }, 'month'))
      .toThrow('month must be a finite number.');
  });

  it('rejects an infinite value', () => {
    expect(() => optionalNumber({ month: Number.NaN }, 'month'))
      .toThrow('month must be a finite number.');
  });
});

describe('requiredNestedId', () => {
  it('returns the id of the nested resource', () => {
    expect(requiredNestedId({ id: 'account-1' }, 'account')).toBe('account-1');
  });

  it('rejects a nested resource that is not an object', () => {
    expect(() => requiredNestedId('account-1', 'account'))
      .toThrow('account must be an object.');
  });

  it('rejects a null nested resource', () => {
    expect(() => requiredNestedId(null, 'account')).toThrow('account must be an object.');
  });

  it('rejects an array', () => {
    expect(() => requiredNestedId([{ id: 'account-1' }], 'account'))
      .toThrow('account must be an object.');
  });

  it('rejects a nested resource without a valid id', () => {
    expect(() => requiredNestedId({ id: '  ' }, 'account'))
      .toThrow('account.id must be a non-empty string.');
  });

  it('rejects a nested resource whose id is not a string', () => {
    expect(() => requiredNestedId({ id: 1 }, 'account'))
      .toThrow('account.id must be a non-empty string.');
  });
});

describe('optionalNestedId', () => {
  it('returns the id of the nested resource', () => {
    expect(optionalNestedId({ id: 'card-1' }, 'credit_card')).toBe('card-1');
  });

  it('returns undefined when the resource is absent', () => {
    expect(optionalNestedId(undefined, 'credit_card')).toBeUndefined();
  });

  it('returns undefined when the resource is null', () => {
    expect(optionalNestedId(null, 'credit_card')).toBeUndefined();
  });

  it('rejects a nested resource that is not an object', () => {
    expect(() => optionalNestedId('card-1', 'credit_card'))
      .toThrow('credit_card must be an object.');
  });

  it('rejects an array', () => {
    expect(() => optionalNestedId([], 'credit_card'))
      .toThrow('credit_card must be an object.');
  });

  it('rejects a nested resource without a valid id', () => {
    expect(() => optionalNestedId({ id: '' }, 'credit_card'))
      .toThrow('credit_card.id must be a non-empty string.');
  });
});