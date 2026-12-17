'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Mesmo breakpoint usado pelas classes `max-[900px]` do shell. Se mudar aqui,
 * mude também em `buildSidebarAsideTheme` e no `buildNavbarTheme`.
 */
export const MOBILE_VIEWPORT_QUERY = '(max-width: 900px)';

export type TViewportSnapshot = {
  isMobile: boolean;
  /**
   * Incrementa a cada mudança de viewport. Serve para amarrar um estado de UI
   * a uma "sessão" de viewport: o drawer do mobile guarda a geração em que foi
   * aberto, então girar o aparelho ou alargar a janela o invalida sem precisar
   * de um efeito que chame `setState`.
   */
  generation: number;
};

const SERVER_SNAPSHOT: TViewportSnapshot = { isMobile: false, generation: 0 };

/**
 * O snapshot precisa ser o mesmo objeto entre chamadas, senão o React entra em
 * loop de render. Cache por query, atualizado só quando o `matches` muda.
 */
const snapshots = new Map<string, TViewportSnapshot>();

const hasMatchMedia = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function';

const readSnapshot = (query: string): TViewportSnapshot => {
  if (!hasMatchMedia()) {
    return SERVER_SNAPSHOT;
  }

  const isMobile = window.matchMedia(query).matches;
  const previous = snapshots.get(query);

  if (previous && previous.isMobile === isMobile) {
    return previous;
  }

  const next = {
    isMobile,
    generation: (previous?.generation ?? 0) + 1,
  };
  snapshots.set(query, next);

  return next;
};

/**
 * Lê o viewport com `useSyncExternalStore`, não com `useState` + efeito: no
 * servidor o snapshot é desktop (igual ao HTML do SSR) e o React relê o
 * `matchMedia` na hidratação sem mismatch nem render em cascata.
 *
 * O guard de `matchMedia` existe para ambientes sem a API (jsdom), onde o
 * retorno é sempre desktop.
 */
export const useIsMobileViewport = (query: string = MOBILE_VIEWPORT_QUERY): TViewportSnapshot => {
  const subscribe = useCallback((onStoreChange: () => void) => {
    if (!hasMatchMedia()) {
      return () => {};
    }

    const mediaQuery = window.matchMedia(query);
    mediaQuery.addEventListener('change', onStoreChange);

    return () => mediaQuery.removeEventListener('change', onStoreChange);
  }, [query]);

  const getSnapshot = useCallback(() => readSnapshot(query), [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
};
