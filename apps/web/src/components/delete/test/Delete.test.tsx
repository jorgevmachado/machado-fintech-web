import { fireEvent, render, screen } from '@testing-library/react';

import Delete from '../Delete';

describe('Delete', () => {
  it('renders the basic confirmation and invokes the provided callbacks', () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn();

    render(<Delete identifier="item-7" onClose={onClose} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('item-7');
  });

  it('renders optional title, description, item details, and custom confirmation label', () => {
    render(
      <Delete
        identifier="item-8"
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        title="Remove account?"
        description="This action cannot be undone."
        itemLabel="Account"
        itemValue="Everyday"
        confirmLabel="Remove"
      />,
    );

    expect(screen.getByText('Remove account?')).toBeInTheDocument();
    expect(screen.getByText('This action cannot be undone.')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();
    expect(screen.getByText('Everyday')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });

  it.each([
    ['title only', { title: 'Confirm title' }, 'Confirm title'],
    ['description only', { description: 'Confirm description' }, 'Confirm description'],
  ])('renders the confirmation context with %s', (_name, props, expectedText) => {
    render(<Delete identifier="x" onClose={jest.fn()} onSubmit={jest.fn()} {...props} />);

    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });

  it.each([
    ['item label only', { itemLabel: 'Name' }, 'Name'],
    ['item value only', { itemValue: 'Checking' }, 'Checking'],
  ])('renders item details with %s', (_name, props, expectedText) => {
    render(<Delete identifier="x" onClose={jest.fn()} onSubmit={jest.fn()} {...props} />);

    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });

  it('disables cancellation while confirmation is in progress', () => {
    render(
      <Delete
        identifier="item-9"
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        isConfirming
      />,
    );

    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
  });
});
