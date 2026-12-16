import { render } from '@testing-library/react';

import CategoryForm from '../components/form/CategoryForm';
import { Category } from '../schemas';

const showAlert = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    Form: jest.fn(() => null),
  };
});

const createdAt = new Date('2026-01-01T00:00:00.000Z');

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
};

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

function category(props: Partial<Parameters<typeof Category.tryCreate>[0]> = {}) {
  return Category.tryCreate({
    id: 'category-1',
    name: 'Alimentação',
    is_active: true,
    subcategories: [{
      id: 'subcategory-1',
      name: 'Mercado',
      is_active: true,
      order: 1,
      created_at: createdAt,
    }],
    created_at: createdAt,
    ...props,
  });
}

describe('CategoryForm props', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts empty when creating', () => {
    render(<CategoryForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({ name: '', color: '', icon: '' });
  });

  it('prefills every field when editing', () => {
    render(
      <CategoryForm
        item={category({ name: 'Lazer', color: '#000', icon: 'gamepad' })}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(lastFormProps().initialValues).toEqual({ name: 'Lazer', color: '#000', icon: 'gamepad' });
  });

  it('treats a missing color and icon of the edited item as empty strings', () => {
    render(<CategoryForm item={category()} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(lastFormProps().initialValues).toEqual({ name: 'Alimentação', color: '', icon: '' });
  });

  it('treats missing subcategory colors and icons as empty strings', () => {
    render(<CategoryForm item={category()} onSubmit={jest.fn()} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({ name: 'Alimentação' });

    expect(showAlert).not.toHaveBeenCalled();
  });

  it('alerts with the form message and with the fallback', () => {
    render(<CategoryForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    lastFormProps().onError?.({ errorMessage: 'campo inválido' });
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'campo inválido',
      position: 'top-right',
    });

    lastFormProps().onError?.({});
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'form.validation.required',
      position: 'top-right',
    });
  });

  it('cancels through the form action', () => {
    const onCancel = jest.fn();
    render(<CategoryForm onSubmit={jest.fn()} onCancel={onCancel} />);

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const props = Form.mock.calls.at(-1)?.[0] as {
      actions: { cancel: { onClick: () => void } };
    };
    props.actions.cancel.onClick();

    expect(onCancel).toHaveBeenCalled();
  });

  it('exposes the three fields with the module keys', () => {
    render(<CategoryForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
    const props = Form.mock.calls.at(-1)?.[0] as {
      fields: Array<{ name?: string; label: string; placeholder: string }>;
    };

    expect(props.fields).toEqual([
      expect.objectContaining({
        name: 'name',
        label: 'category.form.name.label',
        placeholder: 'category.form.name.placeholder',
      }),
      expect.objectContaining({
        name: 'color',
        label: 'category.form.color.label',
        placeholder: 'category.form.color.placeholder',
      }),
      expect.objectContaining({
        name: 'icon',
        label: 'category.form.icon.label',
        placeholder: 'category.form.icon.placeholder',
      }),
    ]);
  });

  it('treats a submit without a name as blank and refuses it', () => {
    const onSubmit = jest.fn();
    render(<CategoryForm item={category()} onSubmit={onSubmit} onCancel={jest.fn()} />);

    lastFormProps().onSuccess?.({});

    expect(onSubmit).not.toHaveBeenCalled();
    expect(showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'form.validation.required',
    }));
  });
});