import { act, renderHook } from '@testing-library/react';

import useLocalStorage from '../use-local-storage';

describe('useLocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses the initial value when the key is not stored', () => {
    const { result } = renderHook(() => useLocalStorage('theme', 'dark'));

    expect(result.current[0]).toBe('dark');
  });

  it('loads and deserializes a stored value', () => {
    localStorage.setItem('count', '7');
    const deserialize = jest.fn((raw: string) => Number(raw));

    const { result } = renderHook(() =>
      useLocalStorage('count', 0, { deserialize }),
    );

    expect(result.current[0]).toBe(7);
    expect(deserialize).toHaveBeenCalledWith('7');
  });

  it('uses the initial value when storage access fails', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    const { result } = renderHook(() => useLocalStorage('broken', 'fallback'));

    expect(result.current[0]).toBe('fallback');
  });

  it('uses the initial value when deserialization fails', () => {
    localStorage.setItem('broken', 'invalid');
    const deserialize = jest.fn((): never => {
      throw new Error('invalid value');
    });
    const { result } = renderHook(() => useLocalStorage('broken', 'fallback', { deserialize }));

    expect(result.current[0]).toBe('fallback');
  });

  it('updates and persists values using direct values and updater functions', () => {
    const { result } = renderHook(() => useLocalStorage('count', 1));

    act(() => result.current[1](3));
    expect(result.current[0]).toBe(3);
    expect(localStorage.getItem('count')).toBe('3');

    act(() => result.current[1]((current) => current + 2));
    expect(result.current[0]).toBe(5);
    expect(localStorage.getItem('count')).toBe('5');
  });

  it('keeps state updated when serialization fails', () => {
    const { result } = renderHook(() =>
      useLocalStorage('count', 1, {
        serialize: () => { throw new Error('serialization failed'); },
      }),
    );

    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
  });

  it('keeps state updated when storage persistence fails', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage is blocked'); });
    const { result } = renderHook(() => useLocalStorage('count', 1));

    act(() => result.current[1](2));

    expect(result.current[0]).toBe(2);
  });

  it('removes the stored value and resets to the initial value', () => {
    localStorage.setItem('theme', '"light"');
    const { result } = renderHook(() => useLocalStorage('theme', 'dark'));

    act(() => result.current[2]());

    expect(result.current[0]).toBe('dark');
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('resets state even when removing the stored value fails', () => {
    localStorage.setItem('theme', '"light"');
    const { result } = renderHook(() => useLocalStorage('theme', 'dark'));
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });

    act(() => result.current[2]());

    expect(result.current[0]).toBe('dark');
  });
});
