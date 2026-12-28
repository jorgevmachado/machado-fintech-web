/**
 * @jest-environment jsdom
 */
import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { act } from 'react';

import useStatementPreferences from '../hooks/use-statement-preferences';

jest.mock('@fintech/ui', () => ({ useUI: () => ({ locale: 'pt-BR' }) }));

const STORAGE_KEY = 'fintech:statement-preferences';

/**
 * O servidor não tem storage: ele pinta o mês corrente. O cliente, ao hidratar,
 * tem o período restaurado — se o rótulo viesse direto dele, o texto divergiria
 * do HTML e o React regeneraria a árvore. É exatamente o que o gate de
 * hidratação evita, e só aparece num `hydrateRoot` real: `renderHook` roda
 * apenas no cliente e nunca vê o snapshot do servidor.
 */
const Probe = () => {
  const { monthLabel } = useStatementPreferences();
  return createElement('span', { 'data-testid': 'label' }, monthLabel);
};

describe('useStatementPreferences na hidratação', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.innerHTML = '';
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  it('should not diverge from the server markup when a past month is stored', () => {
    const serverLabel = 'dezembro de 2026';
    const container = document.createElement('div');
    container.innerHTML = `<span data-testid="label">${serverLabel}</span>`;
    document.body.appendChild(container);

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        view: 'table',
        grouping: 'account',
        filtersOpen: false,
        filters: { start_date: '2020-01-01', end_date: '2020-01-31' },
      }),
    );

    const errors: Array<unknown> = [];
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation((...args: Array<unknown>) => {
        errors.push(args[0]);
      });

    act(() => {
      hydrateRoot(container, createElement(Probe));
    });

    consoleError.mockRestore();

    const hydrationErrors = errors.filter((error) => String(error).includes('Hydration'));
    expect(hydrationErrors).toEqual([]);
    // Depois de hidratar, o mês real aparece.
    expect(container.textContent).toBe('janeiro de 2020');
  });
});
