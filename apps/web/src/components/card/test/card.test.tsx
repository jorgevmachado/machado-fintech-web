import { createRef } from 'react';
import { render, screen } from '@testing-library/react';

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../card';

describe('Card components', () => {
  it('renders each component with its default and custom classes', () => {
    render(
      <>
        <Card data-testid="card" className="custom-card" />
        <CardHeader data-testid="header" className="custom-header" />
        <CardTitle data-testid="title" className="custom-title">
          Title
        </CardTitle>
        <CardContent data-testid="content" className="custom-content" />
        <CardFooter data-testid="footer" className="custom-footer" />
      </>,
    );

    expect(screen.getByTestId('card')).toHaveClass('rounded-lg', 'custom-card');
    expect(screen.getByTestId('header')).toHaveClass('flex', 'custom-header');
    expect(screen.getByTestId('title')).toHaveClass('font-semibold', 'custom-title');
    expect(screen.getByTestId('content')).toHaveClass('p-5', 'custom-content');
    expect(screen.getByTestId('footer')).toHaveClass('flex', 'custom-footer');
  });

  it('forwards refs and other HTML attributes', () => {
    const ref = createRef<HTMLDivElement>();

    render(<Card ref={ref} aria-label="Summary card" />);

    expect(ref.current).toHaveAttribute('aria-label', 'Summary card');
    expect(ref.current).toHaveClass('border');
  });

  it('renders base classes when no custom class is provided', () => {
    render(
      <>
        <Card data-testid="card" />
        <CardHeader data-testid="header" />
        <CardTitle data-testid="title">Title</CardTitle>
        <CardContent data-testid="content" />
        <CardFooter data-testid="footer" />
      </>,
    );

    expect(screen.getByTestId('card').className).not.toContain('undefined');
    expect(screen.getByTestId('header').className).toContain('space-y-1.5');
    expect(screen.getByTestId('title').className).toContain('tracking-tight');
    expect(screen.getByTestId('content').className).toContain('pt-0');
    expect(screen.getByTestId('footer').className).toContain('items-center');
  });
});
