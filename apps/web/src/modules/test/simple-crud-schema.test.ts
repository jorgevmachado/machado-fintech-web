import {
  SIMPLE_CRUD_CREATED_AT,
  SIMPLE_CRUD_MODULES,
  type SimpleCrudModule,
} from './simple-crud-modules';

describe.each(SIMPLE_CRUD_MODULES)('$label schema', (module: SimpleCrudModule) => {
  const validProps = {
    id: 'item-1',
    name: 'Registro',
    createdAt: SIMPLE_CRUD_CREATED_AT,
  };

  it('creates the entity with the provided fields', () => {
    const item = module.Schema.tryCreate(validProps);

    expect(item).toMatchObject(validProps);
  });

  it('rejects an invalid created_at with the module alias in the message', () => {
    expect(() =>
      module.Schema.tryCreate({ ...validProps, createdAt: new Date('invalid') }),
    ).toThrow(`Invalid ${module.schemaAlias} created_at`);
  });

  it('rejects an invalid updated_at', () => {
    expect(() =>
      module.Schema.tryCreate({ ...validProps, updatedAt: new Date('invalid') }),
    ).toThrow(`Invalid ${module.schemaAlias} updated_at`);
  });

  it('rejects an invalid deleted_at', () => {
    expect(() =>
      module.Schema.tryCreate({ ...validProps, deletedAt: new Date('invalid') }),
    ).toThrow(`Invalid ${module.schemaAlias} deleted_at`);
  });

  it('accepts optional dates when they are valid', () => {
    const updatedAt = new Date('2026-02-01T00:00:00.000Z');
    const deletedAt = new Date('2026-03-01T00:00:00.000Z');

    const item = module.Schema.tryCreate({ ...validProps, updatedAt, deletedAt });

    expect(item).toMatchObject({ updatedAt, deletedAt });
  });

  it('converts the entity back into a plain object without losing fields', () => {
    const item = module.Schema.tryCreate(validProps);

    expect(module.Schema.toInterface(item)).toEqual({
      id: validProps.id,
      name: validProps.name,
      createdAt: validProps.createdAt,
      updatedAt: undefined,
      deletedAt: undefined,
    });
  });
});