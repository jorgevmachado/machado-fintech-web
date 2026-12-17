import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import useCategories from '../hooks/use-categories';
import { Category } from '../schemas';
import { categoryBffService } from '../services/bff';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const meta = { current_page: 1, total_pages: 3, total: 3, limit: 10, offset: 0 };

function category(name = 'Alimentação') {
  return Category.tryCreate({
    id: 'category-1',
    name,
    is_active: true,
    subcategories: [],
    created_at: createdAt,
  });
}

type Hook = ReturnType<typeof useCategories>;

describe('useCategories', () => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  beforeEach(() => {
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(categoryBffService, 'fetchList').mockResolvedValue(Result.ok({ items: [], meta }));
    jest.spyOn(categoryBffService, 'fetchItem').mockResolvedValue(Result.ok(category()));
    jest.spyOn(categoryBffService, 'create').mockResolvedValue(Result.ok(category()));
    jest.spyOn(categoryBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(categoryBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  function render() {
    return renderHook<Hook, unknown>(() => useCategories());
  }

  it('stores the paginated items and meta', async () => {
    const item = category();
    jest.mocked(categoryBffService.fetchList).mockResolvedValue(Result.ok({ items: [item], meta }));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta });
    expect(result.current.items).toEqual([item]);
    expect(result.current.meta).toEqual(meta);
  });

  it('adds the default limit of 10 when only the page is given', async () => {
    const { result } = render();
    await act(() => result.current.fetchList({ page: '2' }));

    expect(categoryBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('supports a non-paginated response', async () => {
    const item = category();
    jest.mocked(categoryBffService.fetchList).mockResolvedValue(Result.ok([item]));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta: undefined });
  });

  it('falls back to an empty list when the response has no instance', async () => {
    jest.mocked(categoryBffService.fetchList).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [], meta: undefined });
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'list', messagePrefix: 'category' }),
    );
  });

  it('creates without an identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.persist({ name: 'Nova', is_active: true, subcategories: [] }));

    expect(categoryBffService.create).toHaveBeenCalled();
    expect(categoryBffService.fetchList).toHaveBeenCalled();
  });

  it('updates when the item has an identifier', async () => {
    const { result } = render();
    await act(() =>
      result.current.persist({ id: 'category-1', name: 'Editada', is_active: true, subcategories: [] }),
    );

    expect(categoryBffService.update).toHaveBeenCalledWith(
      'category-1',
      expect.objectContaining({ name: 'Editada' }),
    );
  });

  it('does not refresh when the update fails', async () => {
    jest.mocked(categoryBffService.update).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() =>
      result.current.persist({ id: 'category-1', name: 'Editada', is_active: true, subcategories: [] }),
    );

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('does not refresh when the create fails', async () => {
    jest.mocked(categoryBffService.create).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist({ name: 'Nova', is_active: true, subcategories: [] }));

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });

  it('removes by identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.remove('category-1'));

    expect(categoryBffService.delete).toHaveBeenCalledWith('category-1');
    expect(categoryBffService.fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the delete fails', async () => {
    jest.mocked(categoryBffService.delete).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.remove('category-1'));

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });

  it('returns the item from fetchItem', async () => {
    const item = category();
    jest.mocked(categoryBffService.fetchItem).mockResolvedValue(Result.ok(item));

    const { result } = render();
    const outcome = await act(() => result.current.fetchItem('category-1'));

    expect(outcome).toEqual(item);
  });

  it('goToPage loads the requested page with the default limit', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(categoryBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(2));

    expect(categoryBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('goToPage clamps a page below the first one', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(categoryBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(0));

    // `0` vira `1` e `1` já é a página carregada: nada a buscar.
    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });

  it('goToPage ignores the page already loaded', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(categoryBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(1));

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });

  it('goToPage does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.goToPage(2));

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });

  it('refresh reloads the list', async () => {
    const { result } = render();
    await act(() => result.current.refresh());

    expect(categoryBffService.fetchList).toHaveBeenCalledTimes(1);
  });

  it('refresh does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.refresh());

    expect(categoryBffService.fetchList).not.toHaveBeenCalled();
  });
});