import { fireEvent, render, screen, within } from '@testing-library/react';

import { CategoryList } from '../components';
import { CategoryPage } from '../pages';
import useCategories from '../hooks/use-categories';
import { Category } from '../schemas';

const openModal = jest.fn();
const closeModal = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useModal: () => ({ modal: null, openModal, closeModal }),
    Pagination: jest.fn(() => null),
  };
});

jest.mock('../hooks/use-categories', () => ({ __esModule: true, default: jest.fn() }));

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function subcategory(overrides: Partial<Parameters<typeof Category.tryCreate>[0]['subcategories'][number]> = {}) {
  return {
    id: 'subcategory-1',
    name: 'Mercado',
    icon: 'cart',
    color: '#112233',
    is_active: true,
    order: 1,
    created_at: createdAt,
    ...overrides,
  };
}

function category(overrides: Partial<Parameters<typeof Category.tryCreate>[0]> = {}) {
  return Category.tryCreate({
    id: 'category-1',
    name: 'Alimentação',
    icon: 'utensils',
    color: '#6366f1',
    is_active: true,
    subcategories: [subcategory()],
    created_at: createdAt,
    ...overrides,
  });
}

const hook = {
  meta: undefined as { current_page: number; total_pages: number } | undefined,
  items: [] as Array<Category>,
  isLoading: false,
  fetchList: jest.fn(),
  persist: jest.fn(),
  goToPage: jest.fn(),
  remove: jest.fn(),
};

describe('CategoryList', () => {
  it('shows the empty state', () => {
    render(<CategoryList items={[]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('category.list.empty')).toBeTruthy();
  });

  it('renders the name, the counter and the active badge', () => {
    render(<CategoryList items={[category()]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('Alimentação')).toBeTruthy();
    expect(screen.getByText('category.subcategory.counter')).toBeTruthy();
    expect(screen.getByText('category.active')).toBeTruthy();
  });

  it('renders the inactive badge for an inactive category', () => {
    render(<CategoryList items={[category({ is_active: false })]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('category.inactive')).toBeTruthy();
  });

  it('renders the inactive badge of a subcategory', () => {
    render(
      <CategoryList
        items={[category({ subcategories: [subcategory({ is_active: false })] })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText('Expand subcategories'));

    expect(screen.getByText('category.inactive')).toBeTruthy();
  });

  it('renders the icon when present and the initial letter otherwise', () => {
    const { rerender } = render(
      <CategoryList items={[category()]} onEdit={jest.fn()} onDelete={jest.fn()} />,
    );
    expect(screen.getByLabelText('utensils')).toBeTruthy();

    rerender(
      <CategoryList
        items={[category({ name: 'alfa', icon: undefined, color: undefined })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('expands and collapses the subcategory list', () => {
    render(<CategoryList items={[category()]} onEdit={jest.fn()} onDelete={jest.fn()} />);

    const toggle = screen.getByLabelText('Expand subcategories');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Collapse subcategories')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Mercado')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Collapse subcategories'));
    expect(screen.queryByText('Mercado')).toBeNull();
  });

  it('renders the subcategories in order with their position', () => {
    render(
      <CategoryList
        items={[category({
          subcategories: [
            subcategory({ id: 'subcategory-2', name: 'Feira', order: 2 }),
            subcategory({ id: 'subcategory-1', name: 'Mercado', order: 1 }),
          ],
        })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText('Expand subcategories'));

    // O `<li>` da categoria também é um listitem e envolve os das subcategorias,
    // então filtrar pelo marcador de posição isola as linhas que interessam.
    const rows = screen.getAllByRole('listitem')
      .filter((row) => /^\d+\./.test(row.textContent ?? ''));

    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Mercado')).toBeTruthy();
    expect(within(rows[0]!).getByText('1.')).toBeTruthy();
    expect(within(rows[1]!).getByText('Feira')).toBeTruthy();
    expect(within(rows[1]!).getByText('2.')).toBeTruthy();
  });

  it('shows the empty subcategory message when the category has none', () => {
    render(
      <CategoryList
        items={[category({ subcategories: [] })]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText('Expand subcategories'));

    expect(screen.getByText('category.subcategory.empty')).toBeTruthy();
  });

  it('calls onEdit and onDelete with the clicked category', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const item = category();

    render(<CategoryList items={[item]} onEdit={onEdit} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('edit'));
    fireEvent.click(screen.getByLabelText('trash'));

    expect(onEdit).toHaveBeenCalledWith(item);
    expect(onDelete).toHaveBeenCalledWith(item);
  });
});

describe('CategoryPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hook.meta = undefined;
    hook.items = [];
    hook.isLoading = false;
    jest.mocked(useCategories).mockReturnValue(hook as never);
  });

  it('loads the first page on mount', () => {
    render(<CategoryPage />);

    expect(hook.fetchList).toHaveBeenCalledWith({ page: '1' });
  });

  it('shows the loading text', () => {
    hook.isLoading = true;
    render(<CategoryPage />);

    expect(screen.getByText('category.list.loading')).toBeTruthy();
  });

  it('opens the create modal', () => {
    render(<CategoryPage />);

    fireEvent.click(screen.getByText('category.create.title'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'category.create.title' }),
    );
  });

  it('opens the edit modal with the category name', () => {
    hook.items = [category({ name: 'Original' })];
    render(<CategoryPage />);

    fireEvent.click(screen.getByLabelText('edit'));

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'category.edit.title, {name: Original}' }),
    );
  });

  it('persists the submitted payload', async () => {
    render(<CategoryPage />);
    fireEvent.click(screen.getByText('category.create.title'));

    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (item: unknown) => Promise<void> } };
    };
    await config.children.props.onSubmit({ name: 'Nova' });

    expect(hook.persist).toHaveBeenCalledWith({ name: 'Nova' });
    expect(closeModal).toHaveBeenCalled();
  });

  it('removes the category through the delete modal', async () => {
    hook.items = [category()];
    render(<CategoryPage />);

    fireEvent.click(screen.getByLabelText('trash'));
    const config = openModal.mock.calls.at(-1)?.[0] as {
      children: { props: { onSubmit: (id: string) => Promise<void> } };
    };
    await config.children.props.onSubmit('category-1');

    expect(hook.remove).toHaveBeenCalledWith('category-1');
  });

  it('renders the pagination and forwards the page change', () => {
    const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
    hook.items = [category()];
    hook.meta = { current_page: 1, total_pages: 3 };
    render(<CategoryPage />);

    const props = Pagination.mock.calls.at(-1)?.[0] as {
      totalPages: number;
      onPageChange: (page: number) => void;
    };
    expect(props.totalPages).toBe(3);
    props.onPageChange(2);
    expect(hook.goToPage).toHaveBeenCalledWith(2);
  });

  it('hides the pagination when there are no items', () => {
    const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
    hook.meta = { current_page: 1, total_pages: 3 };
    render(<CategoryPage />);

    expect(Pagination).not.toHaveBeenCalled();
  });
});