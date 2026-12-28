/**
 * @jest-environment node
 */

import {
  getThemeSnapshot,
  persistTheme,
  readAppliedTheme,
  readStoredTheme,
  subscribeTheme,
} from '../../../src/components/theme-switcher/theme-storage';

/**
 * Os acessores rodam também no servidor: `Navigation` lê o tema durante o SSR
 * e `getThemeServerSnapshot` é chamado na hidratação. Este arquivo usa o
 * ambiente `node`, onde `window` e `document` realmente não existem — apagar
 * os globais do jsdom não funciona, porque são getters não configuráveis.
 */
describe('theme-storage no servidor', () => {
  it('should not read the document when there is no document', () => {
    expect(typeof document).toBe('undefined');

    expect(readAppliedTheme()).toBeUndefined();
  });

  it('should not touch storage when there is no window', () => {
    expect(typeof window).toBe('undefined');

    expect(readStoredTheme()).toBeUndefined();
  });

  it('should skip persistence when there is no window', () => {
    expect(() => persistTheme('dark')).not.toThrow();
  });

  it('should return a no-op unsubscribe when there is no window', () => {
    const onChange = jest.fn();
    const unsubscribe = subscribeTheme(onChange);

    expect(() => unsubscribe()).not.toThrow();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should resolve the snapshot to undefined without storage or document', () => {
    expect(getThemeSnapshot()).toBeUndefined();
  });
});
