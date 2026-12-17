/**
 * @jest-environment node
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

import useLocalStorage from '../use-local-storage';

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
});
