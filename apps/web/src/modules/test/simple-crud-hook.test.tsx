import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import {
  SIMPLE_CRUD_MODULES,
  simpleCrudItem,
  type SimpleCrudModule,
} from './simple-crud-modules';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

type HookResult = {
  meta: { current_page: number; total_pages: number } | undefined;
  items: Array<unknown>;
  isLoading: boolean;
  fetchList: (params?: Record<string, string>) => Promise<unknown>;
  fetchItem: (identifier: string) => Promise<unknown>;
  persist: (item: Record<string, unknown>) => Promise<unknown>;
  remove: (identifier: string) => Promise<unknown>;
  refresh: () => Promise<void>;
  goToPage: (page: number) => Promise<void>;
};

const meta = { current_page: 1, total_pages: 3 };

describe.each(SIMPLE_CRUD_MODULES)('$label hook', (module: SimpleCrudModule) => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  /** Cada módulo expõe seu próprio serviço BFF; o teste troca os métodos. */
  function bff() {
    return module.bffService as unknown as {
      fetchList: jest.Mock;
      fetchItem: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  }

  function render() {
    return renderHook(() => module.useModule() as unknown as HookResult);
  }

  beforeEach(() => {
    // `resetAllMocks` limpa a implementação, então o passthrough é redefinido.
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(bff(), 'fetchList').mockResolvedValue(Result.ok({ items: [], meta }));
    jest.spyOn(bff(), 'fetchItem').mockResolvedValue(Result.ok(simpleCrudItem(module)));
    jest.spyOn(bff(), 'create').mockResolvedValue(Result.ok(simpleCrudItem(module)));
    jest.spyOn(bff(), 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(bff(), 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  describe('fetchList', () => {
    it('stores the paginated items and meta', async () => {
      const item = simpleCrudItem(module);
      bff().fetchList.mockResolvedValue(Result.ok({ items: [item], meta }));

      const { result } = render();
      const outcome = await act(() => result.current.fetchList());

      expect(outcome).toEqual({ items: [item], meta });
      expect(result.current.items).toEqual([item]);
      expect(result.current.meta).toEqual(meta);
    });

    it('adds a default limit of 10 when only the page is given', async () => {
      const { result } = render();
      await act(() => result.current.fetchList({ page: '2' }));

      expect(bff().fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
    });

    it('keeps an explicit limit when both page and limit are given', async () => {
      const { result } = render();
      await act(() => result.current.fetchList({ page: '2', limit: '25' }));

      expect(bff().fetchList).toHaveBeenCalledWith({ page: '2', limit: '25' });
    });

    it('supports a non-paginated (array) response', async () => {
      const item = simpleCrudItem(module);
      bff().fetchList.mockResolvedValue(Result.ok([item]));

      const { result } = render();
      const outcome = await act(() => result.current.fetchList());

      expect(outcome).toEqual({ items: [item], meta: undefined });
      expect(result.current.meta).toBeUndefined();
    });

    it('falls back to an empty list when the response has no instance', async () => {
      bff().fetchList.mockResolvedValue(Result.fail('boom'));

      const { result } = render();
      const outcome = await act(() => result.current.fetchList());

      expect(outcome).toEqual({ items: [], meta: undefined });
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: false, type: 'list', messagePrefix: module.messagePrefix }),
      );
    });
  });

  describe('create / update through persist', () => {
    it('creates when the item has no identifier and refreshes the list', async () => {
      const { result } = render();
      await act(() => result.current.persist({ name: 'Novo' }));

      expect(bff().create).toHaveBeenCalledWith({ name: 'Novo' });
      expect(bff().update).not.toHaveBeenCalled();
      expect(bff().fetchList).toHaveBeenCalled();
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: true, type: 'create' }),
      );
    });

    it('updates when the item has an identifier and refreshes the list', async () => {
      const { result } = render();
      await act(() => result.current.persist({ id: 'item-1', name: 'Editado' }));

      expect(bff().update).toHaveBeenCalledWith('item-1', { id: 'item-1', name: 'Editado' });
      expect(bff().create).not.toHaveBeenCalled();
      expect(bff().fetchList).toHaveBeenCalled();
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: true, type: 'update' }),
      );
    });

    /**
     * `persist` escolhe o caminho por `item.id ? update : create`, então um id
     * vazio cai em `create` — o branch `!identifier` de `update` só é
     * alcançável chamando `update` diretamente, que não é exposto pelo hook.
     * O comportamento observável é este: cria em vez de reclamar do id.
     */
    it('treats an empty identifier as a create', async () => {
      const { result } = render();
      await act(() => result.current.persist({ id: '', name: 'Sem id' }));

      expect(bff().create).toHaveBeenCalledWith({ id: '', name: 'Sem id' });
      expect(bff().update).not.toHaveBeenCalled();
    });

    it('does not refresh the list when the create fails', async () => {
      bff().create.mockResolvedValue(Result.fail('boom'));

      const { result } = render();
      await act(() => result.current.persist({ name: 'Novo' }));

      expect(bff().fetchList).not.toHaveBeenCalled();
    });

    it('does not refresh the list when the update fails', async () => {
      bff().update.mockResolvedValue(Result.fail('boom'));

      const { result } = render();
      await act(() => result.current.persist({ id: 'item-1', name: 'Editado' }));

      expect(bff().fetchList).not.toHaveBeenCalled();
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: false, type: 'update' }),
      );
    });
  });

  describe('remove', () => {
    it('deletes by identifier and refreshes the list', async () => {
      const { result } = render();
      await act(() => result.current.remove('item-1'));

      expect(bff().delete).toHaveBeenCalledWith('item-1');
      expect(bff().fetchList).toHaveBeenCalled();
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: true, type: 'delete' }),
      );
    });

    it('does not refresh the list when the delete fails', async () => {
      bff().delete.mockResolvedValue(Result.fail('boom'));

      const { result } = render();
      await act(() => result.current.remove('item-1'));

      expect(bff().fetchList).not.toHaveBeenCalled();
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: false, type: 'delete' }),
      );
    });
  });

  describe('fetchItem', () => {
    it('returns the item and alerts on success', async () => {
      const item = simpleCrudItem(module);
      bff().fetchItem.mockResolvedValue(Result.ok(item));

      const { result } = render();
      const outcome = await act(() => result.current.fetchItem('item-1'));

      expect(outcome).toEqual(item);
      expect(executeServiceAlert).toHaveBeenCalledWith(
        expect.objectContaining({ isOk: true, type: 'item' }),
      );
    });
  });

  describe('goToPage', () => {
    it('loads the requested page once meta is known', async () => {
      const { result } = render();
      await act(() => result.current.fetchList());
      bff().fetchList.mockClear();

      await act(() => result.current.goToPage(2));

      // goToPage delega a fetchList, que injeta o limit default de 10
      expect(bff().fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
    });

    it('ignores a request for the page already loaded', async () => {
      const { result } = render();
      await act(() => result.current.fetchList());
      bff().fetchList.mockClear();

      await act(() => result.current.goToPage(1));

      expect(bff().fetchList).not.toHaveBeenCalled();
    });

    it('clamps a page below the first one', async () => {
      const { result } = render();
      await act(() => result.current.fetchList());
      bff().fetchList.mockClear();

      // página 0 é clampada para 1, que é a página atual → nenhuma chamada
      await act(() => result.current.goToPage(0));

      expect(bff().fetchList).not.toHaveBeenCalled();
    });

    it('does nothing while a request is already running', async () => {
      jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

      const { result } = render();
      await act(() => result.current.goToPage(2));

      expect(bff().fetchList).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('reloads the list', async () => {
      const { result } = render();
      await act(() => result.current.refresh());

      expect(bff().fetchList).toHaveBeenCalledTimes(1);
    });

    it('does nothing while a request is already running', async () => {
      jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

      const { result } = render();
      await act(() => result.current.refresh());

      expect(bff().fetchList).not.toHaveBeenCalled();
    });
  });
});