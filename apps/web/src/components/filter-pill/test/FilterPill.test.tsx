import { fireEvent, render, screen } from '@testing-library/react';

import FilterPill from '../FilterPill';

describe('FilterPill', () => {
  it('renders as an unselected button by default and forwards button props', () => {
    const onClick = jest.fn();
    render(
      <FilterPill onClick={onClick} data-testid="filter" className="custom-filter">
        Open
      </FilterPill>,
    );

    const button = screen.getByRole('button', { name: 'Open' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveClass('custom-filter');

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders an active filter with its numeric count', () => {
    render(
      <FilterPill active count={0}>
        Selected
      </FilterPill>,
    );

    expect(screen.getByRole('button', { name: 'Selected 0' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('0')).toHaveClass('min-w-5');
    expect(screen.getByText('0')).toHaveClass('text-[color:var(--app-accent,#1d4ed8)]');
  });

  it('renders an inactive filter count with inactive styling', () => {
    render(<FilterPill count={12}>All</FilterPill>);

    expect(screen.getByText('12')).toHaveClass('text-[color:var(--app-text-muted,#64748b)]');
  });

  it('does not render a count when count is not numeric', () => {
    render(<FilterPill count={'12' as never}>All</FilterPill>);

    expect(screen.queryByText('12')).not.toBeInTheDocument();
  });
});
