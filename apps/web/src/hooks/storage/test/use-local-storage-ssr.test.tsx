/**
 * @jest-environment node
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

import useLocalStorage, { persistValue } from '../use-local-storage';

describe('useLocalStorage during server rendering', () => {
  it('uses the initial value and skips storage when window is unavailable', () => {
    let actions: ReturnType<typeof useLocalStorage<string>> | undefined;
    const Probe = () => {
      const hookActions = useLocalStorage('theme', 'server-default');
      actions = hookActions;
      const [value] = hookActions;
      return createElement('span', null, value);
    };

    expect(renderToString(createElement(Probe))).toContain('server-default');
    expect(() => actions?.[1]('updated on server')).not.toThrow();
    expect(() => actions?.[2]()).not.toThrow();
  });

  it('does not touch storage when persisting without a browser', () => {
    // O updater do `useState` não roda no servidor, então o caminho sem
    // `window` só é alcançável chamando a função de persistência direto.
    expect(() => persistValue('theme', 'dark', JSON.stringify)).not.toThrow();
  });
});
