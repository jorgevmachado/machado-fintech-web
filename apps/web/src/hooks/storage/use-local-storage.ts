'use client';

import { useCallback, useState } from 'react';

type UseLocalStorageOptions<TValue> = {
  serialize?: (value: TValue) => string;
  deserialize?: (value: string) => TValue;
};

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

/**
 * Grava o valor no storage quando há navegador. Sem navegador (render de
 * servidor) não há o que persistir; com o storage bloqueado, a falha é
 * ignorada de propósito para o estado em memória seguir em frente.
 *
 * Fora do hook porque no servidor o updater do `useState` não executa: sem
 * isso, este caminho nunca seria exercitado por teste.
 */
export function persistValue<TValue>(
  key: string,
  value: TValue,
  serialize: (value: TValue) => string,
): void {
  if (!isBrowser()) {
    return;
  }

  try {
    window.localStorage.setItem(key, serialize(value));
  } catch {
    // Ignore persistence errors and keep in-memory state in sync.
  }
}

export default function useLocalStorage<TValue>(key: string, initialValue: TValue, options?: UseLocalStorageOptions<TValue>) {
  const serialize = options?.serialize ?? JSON.stringify;
  const deserialize = options?.deserialize ?? ((value: string) => JSON.parse(value) as TValue);

  const [storedValue, setStoredValue] = useState<TValue>(() => {
    if (!isBrowser()) {
      return initialValue;
    }

    try {
      const rawValue = window.localStorage.getItem(key);
      return rawValue === null ? initialValue : deserialize(rawValue);
    } catch {
      return initialValue;
    }
  });

  const updateValue = useCallback(
    (value: TValue | ((currentValue: TValue) => TValue)) => {
      setStoredValue((currentValue) => {
        const nextValue = value instanceof Function ? value(currentValue) : value;

        persistValue(key, nextValue, serialize);

        return nextValue;
      });
    },
    [key, serialize],
  );

  const removeValue = useCallback(() => {
    if (isBrowser()) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore persistence errors and reset local state anyway.
      }
    }

    setStoredValue(initialValue);
  }, [initialValue, key]);

  return [storedValue, updateValue, removeValue] as const;
}
