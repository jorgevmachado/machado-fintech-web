import { act, renderHook } from '@testing-library/react';

import { Result } from '@fintech/shared';
import { useAlert, useLoading } from '@fintech/ui';

import useCreditCards from '../hooks/use-credit-cards';
import { CreditCard } from '../schemas';
import { CreditCardBrandsMap } from '../enum';
import { creditCardBffService } from '../services/bff';

jest.mock('@fintech/ui', () => ({
  useLoading: jest.fn(),
  useAlert: jest.fn(),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const meta = { current_page: 1, total_pages: 3, total: 3, limit: 10, offset: 0 };

function card() {
  return CreditCard.tryCreate({
    id: 'card-1',
    name: 'Cartão',
    brand: CreditCardBrandsMap.VISA,
    dueDay: 15,
    closingDay: 5,
    isActive: true,
    createdAt,
  });
}

const persistPayload = {
  name: 'Cartão',
  brand: CreditCardBrandsMap.VISA,
  dueDay: 15,
  closingDay: 5,
  isActive: true,
};

type Hook = ReturnType<typeof useCreditCards>;

describe('useCreditCards', () => {
  const execute = jest.fn();
  const executeServiceAlert = jest.fn();

  beforeEach(() => {
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    jest.mocked(useAlert).mockReturnValue({ executeServiceAlert } as never);

    jest.spyOn(creditCardBffService, 'fetchList').mockResolvedValue(
      Result.ok({ items: [], meta }),
    );
    jest.spyOn(creditCardBffService, 'fetchItem').mockResolvedValue(Result.ok(card()));
    jest.spyOn(creditCardBffService, 'create').mockResolvedValue(Result.ok(card()));
    jest.spyOn(creditCardBffService, 'update').mockResolvedValue(Result.ok({ message: 'ok' }));
    jest.spyOn(creditCardBffService, 'delete').mockResolvedValue(Result.ok({ message: 'ok' }));
  });

  afterEach(() => jest.restoreAllMocks());

  function render() {
    return renderHook<Hook, unknown>(() => useCreditCards());
  }

  it('stores the paginated items and meta', async () => {
    const item = card();
    jest.mocked(creditCardBffService.fetchList).mockResolvedValue(
      Result.ok({ items: [item], meta }),
    );

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta });
    expect(result.current.items).toEqual([item]);
  });

  it('adds the default limit of 10 when only the page is given', async () => {
    const { result } = render();
    await act(() => result.current.fetchList({ page: '2' }));

    expect(creditCardBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('supports a non-paginated response', async () => {
    const item = card();
    jest.mocked(creditCardBffService.fetchList).mockResolvedValue(Result.ok([item]));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [item], meta: undefined });
  });

  it('falls back to an empty list when the response has no instance', async () => {
    jest.mocked(creditCardBffService.fetchList).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    const outcome = await act(() => result.current.fetchList());

    expect(outcome).toEqual({ items: [], meta: undefined });
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'list', messagePrefix: 'card' }),
    );
  });

  it('creates without an identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.persist(persistPayload));

    expect(creditCardBffService.create).toHaveBeenCalledWith(persistPayload);
    expect(creditCardBffService.fetchList).toHaveBeenCalled();
  });

  it('updates when the item has an identifier', async () => {
    const { result } = render();
    await act(() => result.current.persist({ ...persistPayload, id: 'card-1' }));

    expect(creditCardBffService.update).toHaveBeenCalledWith('card-1', {
      ...persistPayload,
      id: 'card-1',
    });
  });

  it('does not refresh when the update fails', async () => {
    jest.mocked(creditCardBffService.update).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist({ ...persistPayload, id: 'card-1' }));

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
    expect(executeServiceAlert).toHaveBeenCalledWith(
      expect.objectContaining({ isOk: false, type: 'update' }),
    );
  });

  it('does not refresh when the create fails', async () => {
    jest.mocked(creditCardBffService.create).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.persist(persistPayload));

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
  });

  it('removes by identifier and refreshes the list', async () => {
    const { result } = render();
    await act(() => result.current.remove('card-1'));

    expect(creditCardBffService.delete).toHaveBeenCalledWith('card-1');
    expect(creditCardBffService.fetchList).toHaveBeenCalled();
  });

  it('does not refresh when the delete fails', async () => {
    jest.mocked(creditCardBffService.delete).mockResolvedValue(Result.fail('boom'));

    const { result } = render();
    await act(() => result.current.remove('card-1'));

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
  });

  it('returns the item from fetchItem', async () => {
    const item = card();
    jest.mocked(creditCardBffService.fetchItem).mockResolvedValue(Result.ok(item));

    const { result } = render();
    const outcome = await act(() => result.current.fetchItem('card-1'));

    expect(outcome).toEqual(item);
  });

  it('goToPage loads the requested page with the default limit', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(creditCardBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(2));

    expect(creditCardBffService.fetchList).toHaveBeenCalledWith({ page: '2', limit: '10' });
  });

  it('goToPage ignores the page already loaded', async () => {
    const { result } = render();
    await act(() => result.current.fetchList());
    jest.mocked(creditCardBffService.fetchList).mockClear();

    await act(() => result.current.goToPage(1));

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
  });

  it('goToPage does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.goToPage(2));

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
  });

  it('refresh reloads the list', async () => {
    const { result } = render();
    await act(() => result.current.refresh());

    expect(creditCardBffService.fetchList).toHaveBeenCalledTimes(1);
  });

  it('refresh does nothing while a request is running', async () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);

    const { result } = render();
    await act(() => result.current.refresh());

    expect(creditCardBffService.fetchList).not.toHaveBeenCalled();
  });
});