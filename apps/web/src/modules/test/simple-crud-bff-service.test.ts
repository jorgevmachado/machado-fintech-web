import { HttpClient, Result } from '@fintech/shared';

import {
  SIMPLE_CRUD_MODULES,
  type SimpleCrudModule,
} from './simple-crud-modules';

type BffInternals = {
  toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
  toPersist: (data: { name: string }) => Record<string, unknown>;
};

function internals(module: SimpleCrudModule): BffInternals {
  return module.bffService as unknown as BffInternals;
}

describe.each(SIMPLE_CRUD_MODULES)('$label BFF service', (module: SimpleCrudModule) => {
  afterEach(() => jest.restoreAllMocks());

  describe('toFilter', () => {
    it('returns undefined when no filter is given', () => {
      expect(internals(module).toFilter()).toBeUndefined();
    });

    it('forwards every truthy supported filter', () => {
      expect(
        internals(module).toFilter({
          page: '2',
          limit: '10',
          order_by: 'name',
          clean_cache: true,
          with_deleted: true,
          name: 'Registro',
        }),
      ).toEqual({
        page: '2',
        limit: '10',
        order_by: 'name',
        clean_cache: true,
        with_deleted: true,
        name: 'Registro',
      });
    });

    /**
     * `with_deleted: false` é descartado junto com os demais valores falsy.
     * Hoje o efeito prático é o mesmo de omitir o parâmetro, mas um filtro
     * explícito `false` nunca chega ao backend — documentado aqui.
     */
    it('drops an explicit with_deleted: false', () => {
      expect(internals(module).toFilter({ with_deleted: false })).toEqual({});
    });

    it('drops falsy filters instead of sending empty parameters', () => {
      expect(internals(module).toFilter({ page: '', name: '' })).toEqual({});
    });
  });

  describe('toPersist', () => {
    it('keeps only the name', () => {
      expect(internals(module).toPersist({ name: 'Novo' })).toEqual({
        name: 'Novo',
      });
    });
  });

  describe('HTTP contract', () => {
    it('requests the list from the local /api route with the mapped filters', async () => {
      const spy = jest
        .spyOn(HttpClient, 'get')
        .mockResolvedValue(Result.ok({ items: [], meta: {} }));

      await module.bffService.fetchList({ name: 'Registro' });

      expect(spy).toHaveBeenCalledWith({
        path: `/${module.path}`,
        baseUrl: '/api',
        config: { params: { name: 'Registro' } },
      });
    });

    it('requests a single item by identifier', async () => {
      const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok({}));

      await module.bffService.fetchItem('item-1');

      expect(spy).toHaveBeenCalledWith({
        path: `/${module.path}/item-1`,
        baseUrl: '/api',
      });
    });

    it('posts the persisted payload', async () => {
      const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({}));

      await module.bffService.create({ name: 'Novo' });

      expect(spy).toHaveBeenCalledWith({
        path: `/${module.path}`,
        baseUrl: '/api',
        config: { body: { name: 'Novo' } },
      });
    });

    it('puts the persisted payload on the item route', async () => {
      const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({}));

      await module.bffService.update('item-1', { name: 'Editado' });

      expect(spy).toHaveBeenCalledWith({
        path: `/${module.path}/item-1`,
        baseUrl: '/api',
        config: { body: { name: 'Editado' } },
      });
    });

    it('deletes the item route', async () => {
      const spy = jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.ok({}));

      await module.bffService.delete('item-1');

      expect(spy).toHaveBeenCalledWith({
        path: `/${module.path}/item-1`,
        baseUrl: '/api',
      });
    });

    it('propagates a failed response without throwing', async () => {
      jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.fail('boom'));

      const result = (await module.bffService.delete('item-1')) as Result<unknown>;

      expect(result.isFailure).toBe(true);
      expect(result.error).toBe('boom');
    });
  });
});