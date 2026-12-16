import type { ComponentType, ReactElement } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import { BeneficiaryForm, BeneficiaryList } from '../beneficiary/components';
import { BeneficiaryPage } from '../beneficiary/pages';
import useBeneficiaries from '../beneficiary/hooks/use-beneficiaries';
import { InstitutionForm, InstitutionList } from '../institution/components';
import { InstitutionPage } from '../institution/pages';
import useInstitutions from '../institution/hooks/use-institutions';
import { PayerForm, PayerList } from '../payer/components';
import { PayerPage } from '../payer/pages';
import usePayers from '../payer/hooks/use-payers';

import {
  SIMPLE_CRUD_MODULES,
  simpleCrudItem,
  type SimpleCrudModule,
} from './simple-crud-modules';

const showAlert = jest.fn();
const openModal = jest.fn();

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useAlert: () => ({ showAlert }),
    useModal: () => ({ modal: null, openModal, closeModal: jest.fn() }),
    // `Form` e `Pagination` reais dependem de providers; o que este teste verifica
    // é o contrato de props que o módulo entrega a eles.
    Form: jest.fn(() => null),
    Pagination: jest.fn(() => null),
  };
});

jest.mock('../payer/hooks/use-payers', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../beneficiary/hooks/use-beneficiaries', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../institution/hooks/use-institutions', () => ({ __esModule: true, default: jest.fn() }));

type FormProps = {
  onSuccess?: (data: Record<string, string>) => void;
  onError?: (validation: { errorMessage?: string }) => void;
  initialValues?: Record<string, string>;
};

type HookStub = {
  meta: { current_page: number; total_pages: number } | undefined;
  items: Array<unknown>;
  isLoading: boolean;
  fetchList: jest.Mock;
  persist: jest.Mock;
  goToPage: jest.Mock;
  remove: jest.Mock;
};

type Ui = {
  Form: ComponentType<Record<string, unknown>>;
  List: ComponentType<Record<string, unknown>>;
  Page: ComponentType<Record<string, never>>;
  useModule: jest.Mock;
  emptyKey: string;
  inputError: string;
};

const UI: Record<string, Ui> = {
  payer: {
    Form: PayerForm as unknown as Ui['Form'],
    List: PayerList as unknown as Ui['List'],
    Page: PayerPage as unknown as Ui['Page'],
    useModule: usePayers as unknown as jest.Mock,
    emptyKey: 'payer.list.empty',
    inputError: 'payer.errors.input',
  },
  beneficiary: {
    Form: BeneficiaryForm as unknown as Ui['Form'],
    List: BeneficiaryList as unknown as Ui['List'],
    Page: BeneficiaryPage as unknown as Ui['Page'],
    useModule: useBeneficiaries as unknown as jest.Mock,
    emptyKey: 'beneficiary.list.empty',
    inputError: 'beneficiary.errors.input',
  },
  institution: {
    Form: InstitutionForm as unknown as Ui['Form'],
    List: InstitutionList as unknown as Ui['List'],
    Page: InstitutionPage as unknown as Ui['Page'],
    useModule: useInstitutions as unknown as jest.Mock,
    emptyKey: 'institution.list.empty',
    inputError: 'institution.errors.input',
  },
};

function lastFormProps(): FormProps {
  const { Form } = jest.requireMock('@fintech/ui') as { Form: jest.Mock };
  const props = Form.mock.calls.at(-1)?.[0] as FormProps | undefined;
  if (!props) throw new Error('Expected Form to be rendered.');
  return props;
}

function renderPage(ui: Ui): ReactElement {
  return <ui.Page />;
}

describe.each(SIMPLE_CRUD_MODULES)('$label UI', (module: SimpleCrudModule) => {
  const ui = UI[module.label]!;
  let hook: HookStub;

  beforeEach(() => {
    hook = {
      meta: undefined,
      items: [],
      isLoading: false,
      fetchList: jest.fn(),
      persist: jest.fn(),
      goToPage: jest.fn(),
      remove: jest.fn(),
    };
    ui.useModule.mockReturnValue(hook);
  });

  afterEach(() => jest.clearAllMocks());

  describe('form', () => {
    it('prefills the name when editing', () => {
      const item = simpleCrudItem(module, 'Original');
      render(<ui.Form item={item} onSubmit={jest.fn()} onCancel={jest.fn()} />);

      expect(lastFormProps().initialValues).toEqual({ name: 'Original' });
    });

    it('starts empty when creating', () => {
      render(<ui.Form onSubmit={jest.fn()} onCancel={jest.fn()} />);

      expect(lastFormProps().initialValues).toEqual({ name: '' });
    });

    it('submits the name without an identifier when creating', () => {
      const onSubmit = jest.fn();
      render(<ui.Form onSubmit={onSubmit} onCancel={jest.fn()} />);

      lastFormProps().onSuccess?.({ name: 'Novo' });

      expect(onSubmit).toHaveBeenCalledWith({ id: undefined, name: 'Novo' });
    });

    it('keeps the identifier when editing', () => {
      const onSubmit = jest.fn();
      const item = simpleCrudItem(module);
      render(<ui.Form item={item} onSubmit={onSubmit} onCancel={jest.fn()} />);

      lastFormProps().onSuccess?.({ name: 'Editado' });

      expect(onSubmit).toHaveBeenCalledWith({ id: 'item-1', name: 'Editado' });
    });

    it('falls back to an empty name when the form omits it', () => {
      const onSubmit = jest.fn();
      render(<ui.Form onSubmit={onSubmit} onCancel={jest.fn()} />);

      lastFormProps().onSuccess?.({});

      expect(onSubmit).toHaveBeenCalledWith({ id: undefined, name: '' });
    });

    it('alerts with the validation message from the form', () => {
      render(<ui.Form onSubmit={jest.fn()} onCancel={jest.fn()} />);

      lastFormProps().onError?.({ errorMessage: 'campo inválido' });

      expect(showAlert).toHaveBeenCalledWith({
        variant: 'error',
        message: 'campo inválido',
        position: 'top-right',
      });
    });

    it('alerts with the module fallback when the form has no message', () => {
      render(<ui.Form onSubmit={jest.fn()} onCancel={jest.fn()} />);

      lastFormProps().onError?.({});

      expect(showAlert).toHaveBeenCalledWith({
        variant: 'error',
        message: ui.inputError,
        position: 'top-right',
      });
    });
  });

  describe('list', () => {
    it('shows the empty state when there are no items', () => {
      render(<ui.List items={[]} onEdit={jest.fn()} onDelete={jest.fn()} />);

      expect(screen.getByText(ui.emptyKey)).toBeTruthy();
    });

    it('renders the initial letter and the name of each item', () => {
      const item = simpleCrudItem(module, 'alfa');
      render(<ui.List items={[item]} onEdit={jest.fn()} onDelete={jest.fn()} />);

      expect(screen.getByText('alfa')).toBeTruthy();
      expect(screen.getByText('A')).toBeTruthy();
    });

    it('calls onEdit and onDelete with the clicked item', () => {
      const onEdit = jest.fn();
      const onDelete = jest.fn();
      const item = simpleCrudItem(module);
      render(<ui.List items={[item]} onEdit={onEdit} onDelete={onDelete} />);

      // `Icon` expõe o nome do ícone como aria-label
      fireEvent.click(screen.getByLabelText('edit'));
      fireEvent.click(screen.getByLabelText('trash'));

      expect(onEdit).toHaveBeenCalledWith(item);
      expect(onDelete).toHaveBeenCalledWith(item);
    });
  });

  describe('page', () => {
    it('loads the first page on mount', () => {
      render(renderPage(ui));

      expect(hook.fetchList).toHaveBeenCalledWith({ page: '1' });
    });

    it('shows the loading text instead of the list', () => {
      hook.isLoading = true;
      render(renderPage(ui));

      expect(screen.getByText(`${module.messagePrefix}.list.loading`)).toBeTruthy();
      expect(screen.queryByText(ui.emptyKey)).toBeNull();
    });

    it('shows the empty list when there is nothing to display', () => {
      render(renderPage(ui));

      expect(screen.getByText(ui.emptyKey)).toBeTruthy();
    });

    it('opens the create modal from the header button', () => {
      render(renderPage(ui));

      fireEvent.click(screen.getByText(`${module.messagePrefix}.create.title`));

      expect(openModal).toHaveBeenCalledWith(
        expect.objectContaining({ title: `${module.messagePrefix}.create.title` }),
      );
    });

    it('opens the edit modal with the item name', () => {
      hook.items = [simpleCrudItem(module, 'Original')];
      render(renderPage(ui));

      fireEvent.click(screen.getByLabelText('edit'));

      expect(openModal).toHaveBeenCalledWith(
        expect.objectContaining({
          title: `${module.messagePrefix}.edit.title, {name: Original}`,
        }),
      );
    });

    it('persists the form payload and closes the modal', async () => {
      render(renderPage(ui));

      fireEvent.click(screen.getByText(`${module.messagePrefix}.create.title`));
      const config = openModal.mock.calls.at(-1)?.[0] as {
        children: { props: { onSubmit: (item: unknown) => Promise<void> } };
      };
      await config.children.props.onSubmit({ name: 'Novo' });

      expect(hook.persist).toHaveBeenCalledWith({ name: 'Novo' });
    });

    it('removes the item through the delete modal', async () => {
      hook.items = [simpleCrudItem(module)];
      render(renderPage(ui));

      fireEvent.click(screen.getByLabelText('trash'));
      const config = openModal.mock.calls.at(-1)?.[0] as {
        children: { props: { onSubmit: (id: string) => Promise<void> } };
      };
      await config.children.props.onSubmit('item-1');

      expect(hook.remove).toHaveBeenCalledWith('item-1');
    });

    it('renders the pagination when meta and items are present', () => {
      const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
      hook.items = [simpleCrudItem(module)];
      hook.meta = { current_page: 1, total_pages: 3 };
      render(renderPage(ui));

      const props = Pagination.mock.calls.at(-1)?.[0] as {
        totalPages: number;
        currentPage: number;
        onPageChange: (page: number) => void;
      };
      expect(props).toMatchObject({ totalPages: 3, currentPage: 1 });

      props.onPageChange(2);
      expect(hook.goToPage).toHaveBeenCalledWith(2);
    });

    it('hides the pagination when there are no items', () => {
      const { Pagination } = jest.requireMock('@fintech/ui') as { Pagination: jest.Mock };
      hook.meta = { current_page: 1, total_pages: 3 };
      render(renderPage(ui));

      expect(Pagination).not.toHaveBeenCalled();
    });
  });
});