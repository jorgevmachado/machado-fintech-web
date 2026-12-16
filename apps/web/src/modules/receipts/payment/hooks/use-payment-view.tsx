'use client';

import { useCallback, useSyncExternalStore } from 'react';

export type PaymentView = 'table' | 'cards';

const PAYMENT_VIEW_STORAGE_KEY = 'fintech:payment-view';

const CARDS_VIEW_MAX_WIDTH = 1024;

/** Disparado no `window` para que a troca de uma aba alcance as outras. */
const VIEW_CHANGE_EVENT = 'fintech:payment-view-change';

function isPaymentView(value: unknown): value is PaymentView {
  return value === 'table' || value === 'cards';
}

/**
 * A escolha gravada, senão o default do viewport. Lida por
 * `useSyncExternalStore` para o snapshot do servidor (`table`) e a primeira
 * renderização do cliente concordarem — ler `localStorage` ou `innerWidth`
 * durante o render faria a hidratação divergir do HTML.
 */
function getSnapshot(): PaymentView {
  try {
    const stored = window.localStorage.getItem(PAYMENT_VIEW_STORAGE_KEY);
    if (isPaymentView(stored)) {
      return stored;
    }
  } catch {
    // Storage pode estar indisponível (modo privado, cookies bloqueados).
  }

  return window.innerWidth < CARDS_VIEW_MAX_WIDTH ? 'cards' : 'table';
}

function getServerSnapshot(): PaymentView {
  return 'table';
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener(VIEW_CHANGE_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);

  return () => {
    window.removeEventListener(VIEW_CHANGE_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

/** Tabela ou cartões, lembrado entre visitas; telas estreitas começam em cartões. */
export default function usePaymentView() {
  const view = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setView = useCallback((next: PaymentView) => {
    try {
      window.localStorage.setItem(PAYMENT_VIEW_STORAGE_KEY, next);
    } catch {
      // Persistência é best-effort; a escolha em memória ainda vale abaixo.
    }

    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  }, []);

  return { view, setView };
}
