import React from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { Navigation, THEME_STORAGE_KEY } from '../../src';


jest.mock('../../src/components/navbar', () => ({
  Navbar: ({
    title,
    subtitle,
    onToggleSidebar,
    isSidebarCollapsed,
    variant,
    withThemeSwitcher,
    onVariantChange,
  }: {
    title?: string;
    subtitle?: string;
    onToggleSidebar: () => void;
    isSidebarCollapsed: boolean;
    variant: 'light' | 'dark';
    withThemeSwitcher?: boolean;
    onVariantChange?: (variant: 'light' | 'dark') => void;
  }) => (
    <>
      {title && (
        <p>{title}</p>
      )}
      {subtitle && (
        <p>{subtitle}</p>
      )}
      <button
        type="button"
        aria-label="toggle-navbar"
        data-collapsed={isSidebarCollapsed}
        onClick={onToggleSidebar}
      >
        Navbar
      </button>
      {withThemeSwitcher && (
        <>
          <output data-testid="navbar-variant">{variant}</output>
          <button
            type="button"
            aria-label="select-light-theme"
            onClick={() => onVariantChange?.('light')}
          >
            Select light theme
          </button>
        </>
      )}
    </>
  ),
}));


jest.mock('../../src/components/sidebar', () => ({
  Sidebar: ({
    isCollapsed,
    isMobileOpen,
    isMobileInert,
    variant,
    onItemClick,
  }: {
    isCollapsed: boolean;
    isMobileOpen?: boolean;
    isMobileInert?: boolean;
    variant: 'light' | 'dark';
    onItemClick: (item: { href: string; label: string; icon: string }) => void;
  }) => (
    <aside
      data-testid="sidebar"
      data-collapsed={isCollapsed}
      data-mobile-open={isMobileOpen}
      data-mobile-inert={isMobileInert}
      data-variant={variant}
    >
      <button
        type="button"
        aria-label="sidebar-item"
        onClick={() => onItemClick({ href: '/receipt', label: 'Receipt', icon: 'receipt' })}
      >
        Sidebar
      </button>
    </aside>
  ),
}));

/**
 * O shell decide entre colapsar (desktop) e abrir drawer (mobile) lendo
 * `matchMedia`. jsdom não implementa a API, então cada teste que se importa
 * com o viewport instala o seu próprio mock e restaura no `afterEach`.
 */
const mockViewport = (isMobile: boolean) => {
  const listeners = new Set<() => void>();
  let matches = isMobile;

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: jest.fn((query: string) => ({
      get matches() {
        return matches;
      },
      media: query,
      onchange: null,
      addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
      addListener: (listener: () => void) => listeners.add(listener),
      removeListener: (listener: () => void) => listeners.delete(listener),
      dispatchEvent: () => false,
    })),
  });

  /** Simula girar o aparelho / alargar a janela. */
  return (nextIsMobile: boolean) => {
    matches = nextIsMobile;
    listeners.forEach((listener) => listener());
  };
};


const defaultProps = {
  menu: [
    {
      href: '/home',
      label: 'Home',
      icon: 'home',
    },
  ],

  logout: {
    label: 'Logout',
    onClick: jest.fn(),
  },

  variant: 'dark' as const,

  pathname: '/home',

  onItemClick: jest.fn(),

  isAuthenticated: true,

  children: (
    <div>
      Content
    </div>
  ),
};


const renderNavigation = (
  props = {},
) => {
  return render(
    <Navigation
      {...defaultProps}
      {...props}
    />,
  );
};



describe('Navigation', () => {

  afterEach(() => {
    // Remove o mock de viewport: sem `matchMedia` o hook responde desktop.
    delete (window as { matchMedia?: unknown }).matchMedia;
  });


  it('should render children content', () => {

    renderNavigation({ withLanguageSwitch: true });


    expect(
      screen.getByText('Content'),
    )
    .toBeInTheDocument();

  });



  it('should render navbar when authenticated', () => {

    renderNavigation();


    expect(
      screen.getByRole('button', {
        name: 'toggle-navbar',
      }),
    )
    .toBeInTheDocument();

  });



  it('should render sidebar when authenticated', () => {

    renderNavigation();


    expect(
      screen.getByTestId('sidebar'),
    )
    .toBeInTheDocument();

  });



  it('should not render sidebar when not authenticated', () => {

    renderNavigation({
      isAuthenticated: false,
    });


    expect(
      screen.queryByTestId('sidebar'),
    )
    .not
    .toBeInTheDocument();

  });



  it('should toggle sidebar collapsed state', () => {

    renderNavigation();


    const navbarButton =
      screen.getByRole('button', {
        name: 'toggle-navbar',
      });


    const sidebar =
      screen.getByTestId('sidebar');


    expect(sidebar)
    .toHaveAttribute(
      'data-collapsed',
      'false',
    );


    fireEvent.click(navbarButton);


    expect(sidebar)
    .toHaveAttribute(
      'data-collapsed',
      'true',
    );


    fireEvent.click(navbarButton);


    expect(sidebar)
    .toHaveAttribute(
      'data-collapsed',
      'false',
    );

  });



  it('should not render the overlay on desktop, where the sidebar shares the layout', () => {

    mockViewport(false);

    renderNavigation();


    expect(
      screen.queryByRole('button', {
        name: 'Navigation Close Sidebar',
      }),
    )
    .not
    .toBeInTheDocument();

  });


  it('should keep the sidebar visible and inert-free on desktop after toggling collapse', () => {

    mockViewport(false);

    renderNavigation();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'toggle-navbar',
      }),
    );


    const sidebar = screen.getByTestId('sidebar');

    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    expect(sidebar).toHaveAttribute('data-mobile-inert', 'false');
  });


  describe('mobile drawer', () => {

    beforeEach(() => {
      mockViewport(true);
    });


    it('should start with the drawer closed instead of covering the content', () => {
      renderNavigation();

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-inert', 'true');
      expect(
        screen.queryByRole('button', {
          name: 'Navigation Close Sidebar',
        }),
      )
      .not
      .toBeInTheDocument();
    });


    it('should open the drawer and render the overlay when the navbar button is clicked', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-inert', 'false');
      expect(
        screen.getByRole('button', {
          name: 'Navigation Close Sidebar',
        }),
      )
      .toBeInTheDocument();
    });


    it('should keep the labels visible when the drawer opens, without collapsing the sidebar', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      // Colapsar no mobile esconderia os rótulos do menu; o drawer precisa
      // abrir com o painel expandido.
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'false');
    });


    it('should close the drawer when the navbar button is toggled again', () => {
      // O mesmo botão abre e fecha: sem isso o único caminho de fechamento
      // seria o overlay ou Escape.
      renderNavigation();

      const toggle = screen.getByRole('button', {
        name: 'toggle-navbar',
      });

      fireEvent.click(toggle);
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');

      fireEvent.click(toggle);
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
    });


    it('should keep the drawer open when a key other than Escape is pressed', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );
      fireEvent.keyDown(document, { key: 'a' });

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');
    });


    it('should close the drawer when the overlay is clicked', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Navigation Close Sidebar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
    });


    it('should close the drawer when Escape is pressed', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );
      fireEvent.keyDown(document, { key: 'Escape' });

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
    });


    it('should close the drawer after navigating to a menu item', () => {
      const onItemClick = jest.fn();

      renderNavigation({ onItemClick });

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );
      fireEvent.click(
        screen.getByRole('button', {
          name: 'sidebar-item',
        }),
      );

      expect(onItemClick).toHaveBeenCalledWith({
        href: '/receipt',
        label: 'Receipt',
        icon: 'receipt',
      });
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
    });


    it('should close the drawer when the route changes underneath it', () => {
      const { rerender } = renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');

      rerender(
        <Navigation
          {...defaultProps}
          pathname="/receipt"
        />,
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
    });


    it('should reopen the drawer on the first toggle after a route change', () => {
      const { rerender } = renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      rerender(
        <Navigation
          {...defaultProps}
          pathname="/receipt"
        />,
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');
    });


    it('should lock the page scroll while the drawer is open and release it when closed', () => {
      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(document.body.style.overflow).toBe('hidden');

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(document.body.style.overflow).toBe('');
    });


    it('should close the drawer and release the scroll lock when the viewport becomes desktop', () => {
      const setViewport = mockViewport(true);

      renderNavigation();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(document.body.style.overflow).toBe('hidden');

      act(() => setViewport(false));

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'false');
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-inert', 'false');
      expect(document.body.style.overflow).toBe('');
    });


    it('should open the drawer expanded even when the desktop panel was collapsed', () => {
      const setViewport = mockViewport(false);

      renderNavigation();

      // Colapsa no desktop: o drawer do mobile não pode herdar esse estado,
      // senão abre só com ícones e o usuário perde os rótulos do menu.
      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'true');

      act(() => setViewport(true));

      fireEvent.click(
        screen.getByRole('button', {
          name: 'toggle-navbar',
        }),
      );

      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-mobile-open', 'true');
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-collapsed', 'false');
    });
  });



  it('should apply primary theme by default', () => {

    renderNavigation();


    expect(
      screen.getByRole('button', {
        name: 'toggle-navbar',
      }),
    )
    .toBeInTheDocument();

  });

  it('updates navbar and sidebar variant when ThemeSwitcher changes it', () => {
    renderNavigation({ withThemeSwitcher: true });

    expect(screen.getByTestId('navbar-variant')).toHaveTextContent('dark');
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-variant', 'dark');

    fireEvent.click(screen.getByRole('button', { name: 'select-light-theme' }));

    expect(screen.getByTestId('navbar-variant')).toHaveTextContent('light');
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-variant', 'light');
  });

  it('should render navbar with title', () => {
    const title = 'Navbar Title';
    renderNavigation({ title });

    expect(
      screen.getByText(title),
    )
    .toBeInTheDocument();
  });

  it('should render navbar with title and withLanguageSwitch', () => {
    const title = 'navigation.title';
    renderNavigation({ title, withLanguageSwitch: true });

    expect(
      screen.getByText(title),
    )
    .toBeInTheDocument();
  });

  it('should render navbar with subtitle', () => {
    const subtitle = 'Navbar Subtitle';
    renderNavigation({ subtitle });

    expect(
      screen.getByText(subtitle),
    )
    .toBeInTheDocument();
  });

  it('should render navbar with subtitle withLanguageSwitch', () => {
    const subtitle = 'navigation.subtitle';
    renderNavigation({ subtitle, withLanguageSwitch: true });

    expect(
      screen.getByText(subtitle),
    )
    .toBeInTheDocument();
  });

  describe('theme persistence', () => {
    beforeEach(() => {
      delete document.documentElement.dataset.theme;
      window.localStorage.clear();
    });

    it('should persist the theme chosen in the switcher', () => {
      renderNavigation({ withThemeSwitcher: true });

      fireEvent.click(screen.getByRole('button', { name: 'select-light-theme' }));

      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    });

    it('should restore the stored theme on mount', () => {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');

      renderNavigation({ withThemeSwitcher: true });

      expect(screen.getByTestId('navbar-variant')).toHaveTextContent('light');
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-variant', 'light');
    });

    it('should keep the variant prop when there is no stored preference', () => {
      renderNavigation({ withThemeSwitcher: true });

      expect(screen.getByTestId('navbar-variant')).toHaveTextContent('dark');
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    });

    it('should publish the theme on the document even without the switcher', () => {
      // O shell é o dono do tema: `Modal` e `Alert` vivem fora dele e só
      // herdam os tokens se `data-theme` estiver no `<html>`. Se o shell
      // dependesse do `ThemeSwitcher` para publicar, um consumidor sem
      // `withThemeSwitcher` ficaria com o conteúdo no claro.
      renderNavigation({ withThemeSwitcher: false });

      expect(document.documentElement.dataset.theme).toBe('dark');
    });
  });

});