import { DateVO, Result } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import {
  SIMPLE_CRUD_CREATED_AT,
  SIMPLE_CRUD_MODULES,
  type SimpleCrudModule,
} from './simple-crud-modules';

type ApiData = {
  id: string;
  name: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
};

const apiData: ApiData = {
  id: 'item-1',
  name: 'Registro',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
  deleted_at: '2026-03-01T00:00:00.000Z',
};

/**
 * `toData`, `toFilterApiData` e `toPersistApiData` são protegidos: o teste os
 * alcança pelo mesmo caminho que a rota BFF usa (`fetchList`/`create` passam
 * por eles), sem expor os métodos na API pública.
 */
function internals(module: SimpleCrudModule) {
  return module.apiService as unknown as {
    toData: (data: ApiData) => Record<string, unknown>;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

describe.each(SIMPLE_CRUD_MODULES)('$label API service', (module: SimpleCrudModule) => {
  describe('toData', () => {
    it('maps the snake_case API payload into the camelCase domain', () => {
      const domain = internals(module).toData(apiData);

      expect(domain).toMatchObject({
        id: 'item-1',
        name: 'Registro',
        createdAt: SIMPLE_CRUD_CREATED_AT,
      });
      expect(domain.updatedAt).toEqual(new Date('2026-02-01T00:00:00.000Z'));
      expect(domain.deletedAt).toEqual(new Date('2026-03-01T00:00:00.000Z'));
    });

    it('keeps the optional dates undefined when the API omits them', () => {
      const domain = internals(module).toData({
        id: 'item-2',
        name: 'Sem datas',
        created_at: '2026-01-01T00:00:00.000Z',
      });

      expect(domain.updatedAt).toBeUndefined();
      expect(domain.deletedAt).toBeUndefined();
    });

    it('rejects an API payload with an invalid created_at', () => {
      expect(() =>
        internals(module).toData({ ...apiData, created_at: 'not-a-date' }),
      ).toThrow(`Invalid ${module.schemaAlias} created_at`);
    });
  });

  describe('toFilterApiData', () => {
    it('forwards the name filter', () => {
      expect(internals(module).toFilterApiData({ name: 'Registro' })).toEqual({
        name: 'Registro',
      });
    });

    it('omits the name when the query has no name parameter', () => {
      expect(internals(module).toFilterApiData({})).toEqual({});
    });

    it('keeps the pagination defaults from the base service', () => {
      expect(internals(module).toFilterApiData({ page: '2' })).toEqual({
        page: '2',
        limit: '12',
      });
    });
  });

  describe('toPersistApiData', () => {
    it('keeps only the required name', () => {
      expect(
        internals(module).toPersistApiData({ name: 'Novo', id: 'ignored' }),
      ).toEqual({ name: 'Novo' });
    });

    it.each([
      ['missing', {}],
      ['empty', { name: '   ' }],
      ['not a string', { name: 42 }],
    ])('rejects a %s name with a validation error', (_label, body) => {
      expect(() => internals(module).toPersistApiData(body)).toThrow(
        ServiceValidationError,
      );
    });
  });

  describe('HTTP contract', () => {
    it('builds the list URL from the module path', async () => {
      const spy = jest
        .spyOn(
          (await import('@fintech/shared')).HttpClient,
          'get',
        )
        .mockResolvedValue(Result.ok([]));

      await module.apiService.fetchList('token', new URLSearchParams());

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ path: `/${module.path}` }),
      );
      spy.mockRestore();
    });

    it('builds the item URL with the identifier', async () => {
      const spy = jest
        .spyOn(
          (await import('@fintech/shared')).HttpClient,
          'get',
        )
        .mockResolvedValue(Result.ok(apiData));

      await module.apiService.fetchItem('token', 'item-1');

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ path: `/${module.path}/item-1` }),
      );
      spy.mockRestore();
    });

    it('posts the persisted payload to the module path', async () => {
      const spy = jest
        .spyOn(
          (await import('@fintech/shared')).HttpClient,
          'post',
        )
        .mockResolvedValue(Result.ok(apiData));

      await module.apiService.create('token', { name: 'Novo' });

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          path: `/${module.path}`,
          config: expect.objectContaining({ body: { name: 'Novo' } }),
        }),
      );
      spy.mockRestore();
    });

    it('puts the persisted payload on the item URL', async () => {
      const spy = jest
        .spyOn(
          (await import('@fintech/shared')).HttpClient,
          'put',
        )
        .mockResolvedValue(Result.ok({ message: 'ok' }));

      await module.apiService.update('token', 'item-1', { name: 'Editado' });

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          path: `/${module.path}/item-1`,
          config: expect.objectContaining({ body: { name: 'Editado' } }),
        }),
      );
      spy.mockRestore();
    });

    it('deletes the item URL', async () => {
      const spy = jest
        .spyOn(
          (await import('@fintech/shared')).HttpClient,
          'remove',
        )
        .mockResolvedValue(Result.ok({ message: 'ok' }));

      await module.apiService.delete('token', 'item-1');

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ path: `/${module.path}/item-1` }),
      );
      spy.mockRestore();
    });
  });
});

describe('DateVO conversion', () => {
  it('turns an ISO string into a Date', () => {
    expect(DateVO.format.dateTimeStringToDate('2026-01-01T00:00:00.000Z')).toEqual(
      SIMPLE_CRUD_CREATED_AT,
    );
  });
});