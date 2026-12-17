import { renderHook, waitFor } from '@testing-library/react';

import { useInstitutions } from '@/src/modules/institution';

import useAccountInstitutionOptions, {
  filterAccountInstitutionOptions,
  toAccountInstitutionOptions,
} from '../hooks/use-account-institution-options';

jest.mock('@/src/modules/institution', () => ({
  useInstitutions: jest.fn(),
}));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function institution(name: string, id = name) {
  return { id, name, name_code: name.toLowerCase(), createdAt };
}

describe('toAccountInstitutionOptions', () => {
  it('uses the institution name as both value and label', () => {
    expect(toAccountInstitutionOptions([institution('Nubank')])).toEqual([
      { key: 'Nubank', value: 'Nubank', label: 'Nubank' },
    ]);
  });

  it('deduplicates repeated names, since the account stores the name', () => {
    const options = toAccountInstitutionOptions([
      institution('Caixa Econômica Federal', 'id-1'),
      institution('Caixa Econômica Federal', 'id-2'),
      institution('Nubank', 'id-3'),
    ]);

    expect(options).toEqual([
      { key: 'Caixa Econômica Federal', value: 'Caixa Econômica Federal', label: 'Caixa Econômica Federal' },
      { key: 'Nubank', value: 'Nubank', label: 'Nubank' },
    ]);
  });

  it('sorts the options alphabetically for easier scanning', () => {
    const options = toAccountInstitutionOptions([
      institution('Nubank'),
      institution('Alelo'),
      institution('Itaú Unibanco'),
    ]);

    expect(options.map((option) => option.value)).toEqual([
      'Alelo',
      'Itaú Unibanco',
      'Nubank',
    ]);
  });

  it('drops blank names instead of offering an empty option', () => {
    const options = toAccountInstitutionOptions([
      institution('   ', 'id-1'),
      institution('Nubank', 'id-2'),
    ]);

    expect(options).toEqual([{ key: 'Nubank', value: 'Nubank', label: 'Nubank' }]);
  });

  it('trims the name before comparing duplicates', () => {
    const options = toAccountInstitutionOptions([
      institution(' Nubank '),
      institution('Nubank', 'id-2'),
    ]);

    expect(options).toEqual([{ key: 'Nubank', value: 'Nubank', label: 'Nubank' }]);
  });

  it('returns an empty list when there are no institutions', () => {
    expect(toAccountInstitutionOptions([])).toEqual([]);
  });
});

describe('filterAccountInstitutionOptions', () => {
  const itau = { key: 'Itaú Unibanco', value: 'Itaú Unibanco', label: 'Itaú Unibanco' };

  it('matches an accented name typed without the accent', () => {
    expect(filterAccountInstitutionOptions(itau, 'itau')).toBe(true);
  });

  it('ignores case on both sides', () => {
    expect(filterAccountInstitutionOptions(itau, 'ITAÚ')).toBe(true);
  });

  it('still matches the exact accented text', () => {
    expect(filterAccountInstitutionOptions(itau, 'itaú unibanco')).toBe(true);
  });

  it('rejects a name that does not contain the query', () => {
    expect(filterAccountInstitutionOptions(itau, 'nubank')).toBe(false);
  });

  it('falls back to the value when the option has no label', () => {
    expect(filterAccountInstitutionOptions({ key: 'Nubank', value: 'Nubank' }, 'nub'))
      .toBe(true);
  });

  it('searches the description as well', () => {
    expect(
      filterAccountInstitutionOptions(
        { key: 'x', value: 'X', description: 'Banco digital' },
        'digital',
      ),
    ).toBe(true);
  });
});

describe('useAccountInstitutionOptions', () => {
  const fetchList = jest.fn();

  beforeEach(() => {
    fetchList.mockResolvedValue({ items: [institution('Nubank')], meta: undefined });
    jest.mocked(useInstitutions).mockReturnValue({ fetchList, isLoading: false } as never);
  });

  afterEach(() => jest.clearAllMocks());

  it('loads the institutions and exposes them as options', async () => {
    const { result } = renderHook(() => useAccountInstitutionOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchList).toHaveBeenCalledWith({ page: '1', limit: '100' });
    expect(result.current.options).toEqual([
      { key: 'Nubank', value: 'Nubank', label: 'Nubank' },
    ]);
  });

  it('starts in the loading state so the field can show a loading placeholder', async () => {
    const { result } = renderHook(() => useAccountInstitutionOptions());

    expect(result.current.isLoading).toBe(true);

    // Drena o fetch antes de encerrar: sem isso o `setIsLoading(false)` do
    // hook cai fora do `act` e o React loga warning.
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('walks every page so institutions past the first 100 are not lost', async () => {
    fetchList
      .mockResolvedValueOnce({
        items: [institution('Nubank')],
        meta: { total_pages: 2, current_page: 1 },
      })
      .mockResolvedValueOnce({
        items: [institution('Itaú Unibanco')],
        meta: { total_pages: 2, current_page: 2 },
      });

    const { result } = renderHook(() => useAccountInstitutionOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchList).toHaveBeenNthCalledWith(1, { page: '1', limit: '100' });
    expect(fetchList).toHaveBeenNthCalledWith(2, { page: '2', limit: '100' });
    expect(result.current.options.map((option) => option.value)).toEqual([
      'Itaú Unibanco',
      'Nubank',
    ]);
  });

  it('stops at the first page when it is the only one', async () => {
    fetchList.mockResolvedValue({
      items: [institution('Nubank')],
      meta: { total_pages: 1, current_page: 1 },
    });

    const { result } = renderHook(() => useAccountInstitutionOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchList).toHaveBeenCalledTimes(1);
  });

  it('stops when a page comes back empty', async () => {
    // Página cheia sem `meta` faz o loop continuar; a próxima vazia o encerra.
    const fullPage = Array.from({ length: 100 }, (_unused, index) =>
      institution(`Instituição ${index}`, `id-${index}`));

    fetchList
      .mockResolvedValueOnce({ items: fullPage, meta: undefined })
      .mockResolvedValueOnce({ items: [], meta: undefined });

    const { result } = renderHook(() => useAccountInstitutionOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(fetchList).toHaveBeenCalledTimes(2);
    expect(result.current.options).toHaveLength(100);
  });

  it('falls back to an empty list when the request fails', async () => {
    fetchList.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useAccountInstitutionOptions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.options).toEqual([]);
  });

  it('ignores a failure that arrives after unmount', async () => {
    let rejectRequest: (reason: unknown) => void = () => {};
    fetchList.mockReturnValue(new Promise((_resolve, reject) => {
      rejectRequest = reject;
    }));

    const { unmount, result } = renderHook(() => useAccountInstitutionOptions());
    unmount();

    rejectRequest(new Error('boom'));

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
    expect(result.current.options).toEqual([]);
    expect(result.current.isLoading).toBe(true);
  });

  it('ignores a response that arrives after unmount', async () => {
    let resolveRequest: (value: unknown) => void = () => {};
    fetchList.mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));

    const { unmount, result } = renderHook(() => useAccountInstitutionOptions());
    unmount();

    resolveRequest({ items: [institution('Nubank')], meta: undefined });

    await waitFor(() => expect(fetchList).toHaveBeenCalled());
    expect(result.current.options).toEqual([]);
  });
});
