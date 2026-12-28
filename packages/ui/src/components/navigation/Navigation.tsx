'use client';
import React ,{ useCallback ,useEffect ,useState, useMemo ,useSyncExternalStore } from 'react';

import { buildNavigationTheme ,TThemeTone } from '@fintech/theme';

import type { TIcon } from '@fintech/icons';

import { useAppTranslation } from '@fintech/i18n';

import {
  getThemeServerSnapshot,
  getThemeSnapshot,
  persistTheme,
  subscribeTheme,
} from '../theme-switcher/theme-storage';
import type { ThemeMode } from '../theme-switcher';

import { Navbar } from '../navbar';
import { Sidebar, type TMenuItem } from '../sidebar';

import { useIsMobileViewport } from './hooks';

type NavigationProps = {
  tone?: TThemeTone;
  menu: Array<TMenuItem>;
  title?: string;
  logout: {
    label: string;
    onClick: () => void;
  };
  variant: ThemeMode;
  iconLogo?: React.ReactNode | TIcon;
  subtitle?: string;
  children: React.ReactNode;
  pathname: string;
  onItemClick: (item: TMenuItem) => void;
  isAuthenticated: boolean;
  withThemeSwitcher?: boolean;
  withLanguageSwitch?: boolean;
}

export default function Navigation({
  tone = 'primary',
  menu,
  title,
  logout,
  subtitle,
  iconLogo,
  variant,
  children,
  pathname,
  onItemClick,
  isAuthenticated,
  withThemeSwitcher,
  withLanguageSwitch,
}: NavigationProps) {
  const { t } = useAppTranslation();

  /**
   * Dois estados, não um: no desktop o botão do navbar colapsa a largura do
   * painel; no mobile ele abre e fecha o drawer. Compartilhar a mesma flag
   * fazia o drawer nascer aberto (o padrão do desktop é expandido) e o
   * `isCollapsed` escondia os rótulos do menu mobile.
   */
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const viewport = useIsMobileViewport();

  /**
   * O drawer guarda a geração do viewport em que foi aberto. Girar o aparelho
   * ou alargar a janela incrementa essa geração, então o drawer deixa de valer
   * sem precisar de um efeito que chame `setState` depois do paint.
   */
  const [mobileDrawer, setMobileDrawer] = useState<{ generation: number } | null>(null);

  /**
   * Fechar ao navegar é um ajuste de estado durante o render — o padrão que o
   * próprio React documenta para reagir a mudança de prop. Fazer isso num
   * efeito pintaria um frame com o menu antigo aberto sobre a rota nova.
   */
  const [pathnameAtRender, setPathnameAtRender] = useState(pathname);
  if (pathnameAtRender !== pathname) {
    setPathnameAtRender(pathname);
    setMobileDrawer(null);
  }

  const isMobileSidebarOpen = Boolean(
    mobileDrawer && viewport.isMobile && mobileDrawer.generation === viewport.generation,
  );

  const closeMobileSidebar = useCallback(() => {
    setMobileDrawer(null);
  }, []);

  const toggleMobileSidebar = useCallback(() => {
    setMobileDrawer(isMobileSidebarOpen ? null : { generation: viewport.generation });
  }, [isMobileSidebarOpen, viewport.generation]);

  useEffect(() => {
    if (!isMobileSidebarOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobileSidebar();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    /**
     * Trava o scroll do documento enquanto o drawer cobre a tela: sem isso o
     * conteúdo atrás rola junto com o dedo e o menu perde a referência.
     */
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileSidebarOpen, closeMobileSidebar]);

  /**
   * O shell é o dono do tema: o `ThemeSwitcher` que ele renderiza é controlado,
   * então só ele decide o valor e persiste a escolha.
   *
   * A preferência vem de `useSyncExternalStore` e não de um `setState` em
   * efeito: no servidor o snapshot é `undefined` (renderiza o `variant` do
   * SSR) e, na hidratação, o React relê o storage sem mismatch nem render em
   * cascata. Sem isso, um reload perderia a preferência — o switcher controlado
   * gravaria o `variant` da prop por cima da escolha salva.
   */
  const storedTheme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode | undefined>(undefined);
  // `variant` é obrigatório, então não há quarto fallback: um `?? DEFAULT_THEME`
  // aqui seria ramo morto — o default do shell já chega por esta prop.
  const themeMode = selectedTheme ?? storedTheme ?? variant;

  const handleThemeChange = useCallback((nextTheme: ThemeMode) => {
    setSelectedTheme(nextTheme);
    persistTheme(nextTheme);
  }, []);

  /**
   * Publica o tema no `<html>` mesmo quando o switcher não está renderizado.
   * O shell é o dono do tema, então não pode depender de `withThemeSwitcher`
   * para que `Modal`, `Alert` e páginas fora do shell herdem os tokens.
   * Idempotente com a escrita do `ThemeSwitcher` — mesmo valor, mesma chave.
   */
  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
  }, [themeMode]);

  const navigationTheme = useMemo(() => buildNavigationTheme(themeMode), [themeMode]);

  const isMobileSidebarVisible = isAuthenticated && viewport.isMobile && isMobileSidebarOpen;

  const handleToggleSidebar = useCallback(() => {
    if (viewport.isMobile) {
      toggleMobileSidebar();
      return;
    }
    setIsSidebarCollapsed((prev) => !prev);
  }, [viewport.isMobile, toggleMobileSidebar]);

  /**
   * O `Navbar` desenha o ícone a partir de "colapsado". No mobile o que ele
   * deve refletir é o drawer fechado, não a largura do painel.
   */
  const isNavbarSidebarCollapsed = viewport.isMobile
    ? !isMobileSidebarOpen
    : isSidebarCollapsed;

  const translatedMenu = useMemo(() => {
    if(!withLanguageSwitch) {
      return menu;
    }
    return menu.map((item) => ({...item, label: t(item.label)}))
  }, [t, menu, withLanguageSwitch]);

  const translatedTitle = useMemo(() => {
    if(!title) {
      return;
    }
    if(!withLanguageSwitch) {
      return title;
    }
    return t(title);
  }, [t, title, withLanguageSwitch]);

  const translatedSubtitle = useMemo(() => {
    if(!subtitle) {
      return;
    }
    if(!withLanguageSwitch) {
      return subtitle;
    }
    return t(subtitle);
  }, [t, subtitle, withLanguageSwitch]);

  const translatedLogout = useMemo(() => {
    if (!withLanguageSwitch) {
      return logout;
    }
    return {
      ...logout,
      label: t(logout.label),
    }
  }, [t, logout, withLanguageSwitch]);

  return (
    <div
      className="grid min-h-screen grid-rows-[auto_1fr] text-[color:var(--app-text,#0f172a)]"
      style={{ ...navigationTheme.vars, background: navigationTheme.background } as React.CSSProperties}
    >
      <Navbar
        tone={tone}
        icon={iconLogo}
        title={translatedTitle}
        variant={themeMode}
        subtitle={translatedSubtitle}
        isAuthenticated={isAuthenticated}
        onVariantChange={handleThemeChange}
        onToggleSidebar={handleToggleSidebar}
        withThemeSwitcher={withThemeSwitcher}
        withLanguageSwitch={withLanguageSwitch}
        isSidebarCollapsed={isNavbarSidebarCollapsed}
      />

      <div
        className={`
          relative
          min-h-[calc(100vh-72px)]
          ${
          isAuthenticated
            ? 'flex'
            : 'block'
        }
        `}
      >
        {isAuthenticated && (
          <Sidebar
            tone={tone}
            items={translatedMenu}
            variant={themeMode}
            isCollapsed={viewport.isMobile ? false : isSidebarCollapsed}
            isMobileOpen={isMobileSidebarOpen}
            isMobileInert={viewport.isMobile && !isMobileSidebarOpen}
            pathname={pathname}
            logout={translatedLogout}
            onItemClick={(item) => {
              closeMobileSidebar();
              onItemClick(item);
            }}
          />
        )}

        {isMobileSidebarVisible && (
          <button
            type="button"
            className="
              fixed
              inset-x-0
              top-[72px]
              bottom-0
              z-[95]
              cursor-pointer
              border-0
              bg-[rgba(15,23,42,0.42)]
              backdrop-blur-[1px]
            "
            aria-label="Navigation Close Sidebar"
            onClick={closeMobileSidebar}
          />
        )}
        <main
          className="
            min-w-0
            flex-1
            p-[clamp(20px,2.2vw,36px)]
            max-[900px]:p-4
          "
        >
          {children}
        </main>
      </div>
    </div>
  );
};