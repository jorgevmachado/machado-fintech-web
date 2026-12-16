import { Schema } from '../Schema';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function validate(data: Record<string, unknown>, alias = 'recurso') {
  return () => Schema.validateDefaultSchemaDate({ alias, data: data as never });
}

describe('Schema.validateDefaultSchemaDate', () => {
  it('accepts a valid created_at with no optional dates', () => {
    expect(validate({ createdAt })).not.toThrow();
  });

  it('accepts valid optional dates', () => {
    expect(
      validate({
        createdAt,
        updatedAt: new Date('2026-02-01T00:00:00.000Z'),
        deletedAt: new Date('2026-03-01T00:00:00.000Z'),
      }),
    ).not.toThrow();
  });

  it('rejects a missing or invalid created_at with the alias in the message', () => {
    expect(validate({ createdAt: undefined }, 'conta')).toThrow('Invalid conta created_at');
    expect(validate({ createdAt: new Date('invalid') }, 'conta')).toThrow(
      'Invalid conta created_at',
    );
  });

  it('rejects an invalid updated_at', () => {
    expect(validate({ createdAt, updatedAt: new Date('invalid') }, 'conta')).toThrow(
      'Invalid conta updated_at',
    );
  });

  it('rejects an invalid deleted_at', () => {
    expect(validate({ createdAt, deletedAt: new Date('invalid') }, 'conta')).toThrow(
      'Invalid conta deleted_at',
    );
  });

  it('ignores optional dates that are absent', () => {
    expect(validate({ createdAt, updatedAt: undefined, deletedAt: undefined })).not.toThrow();
  });
});