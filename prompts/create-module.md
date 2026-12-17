# name: create-module
## description: Create a new module with the necessary files and structure.

### O Módulo deverá ser criado na pasta `modules` do projeto que ficará em `/src/modules`.

### Deverá conter: 
#### - Opcional caso seja necessário um arquivo `enum.ts` exportando os enums do módulo. 

#### - Uma pasta `schemas` contendo os seguintes arquivos:
  - `index.ts` exportando todos os schemas do módulo.
  - Um arquivo para cada schema do módulo, com o nome do schema com a Primeira Letra em maiúsculo.
  - Um arquivo `types.ts` exportando a interface de props para construir o schema.
    
##### Exemplo: 
```ts
// index.ts
export { Account } from './Payer';
export { TAccount } from './types';
```
```ts
// Account.ts
import { Schema } from '@/src/shared/schema';

import { AccountTypesEnum } from '../enum';

import type { TAccount } from './types';

export class Account extends Schema {
  public readonly id: string;
  public readonly icon?: string;
  public readonly type: AccountTypesEnum;
  public readonly name: string;
  public readonly color?: string;
  public readonly agency?: string;
  public readonly isActive: boolean;
  public readonly description?: string;
  public readonly accountNumber?: string;
  public readonly financialInstitution?: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TAccount) {
    super();
    this.id = props.id;
    this.icon = props.icon;
    this.type = props.type;
    this.name = props.name;
    this.color = props.color;
    this.agency = props.agency;
    this.isActive = props.isActive;
    this.description = props.description;
    this.accountNumber = props.accountNumber;
    this.financialInstitution = props.financialInstitution;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TAccount): Account {
    Schema.validateDefaultSchemaDate({ alias: 'account', data: props });
    return new Account(props);
  }

  public static toInterface(account: Account): TAccount {
    return {
      id: account.id,
      icon: account.icon,
      type: account.type,
      name: account.name,
      color: account.color,
      agency: account.agency,
      isActive: account.isActive,
      description: account.description,
      accountNumber: account.accountNumber,
      financialInstitution: account.financialInstitution,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
      deletedAt: account.deletedAt,
    };
  }
}

```

```ts
// types.ts
import { AccountTypesEnum } from '@/src/modules/account/enum';

export type TAccount = {
  id: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  isActive: boolean;
  description?: string;
  accountNumber?: string;
  financialInstitution?: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}
```

#### - Uma pasta `services` contendo os seguintes arquivos:
  - Uma pasta chamada `api` contendo os seguintes arquivos:
    - `index.ts` exportando todos os serviços da api.
    - Um arquivo para cada serviço do módulo, com o nome do serviço com a Primeira Letra em minusculo seguindo da grafia .api.service.ts.
    - Um arquivo `types.ts` exportando a interface de props para construir o serviço.
  - Uma pasta chamada `bff` contendo os seguintes arquivos:
    - `index.ts` exportando todos os serviços do bff.
    - Um arquivo para cada serviço do módulo, com o nome do serviço com a Primeira Letra em minusculo seguindo da grafia .bff.service.ts.
    - Um arquivo `types.ts` exportando a interface de props para construir o serviço.
##### Exemplo:
###### /api
```ts
// /api/index.ts
export { accountApiService } from './account.api.service';
export type { AccountApiData } from './types';
```
```ts
// /api/types.ts
import type { TBaseFilter } from '@fintech/ui';

import { AccountTypesEnum } from '../../enum';

export type AccountApiData = {
  id: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  is_active: boolean;
  description?: string;
  account_number?: string;
  financial_institution?: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export type AccountFilterApiData = TBaseFilter & {
  name?: string;
  agency?: string;
  is_active?: boolean;
  account_number?: string;
  financial_institution?: string;
}

export type AccountPersistApiData = {
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  is_active: boolean;
  description?: string;
  account_number?: string;
  financial_institution?: string;
}
```

```ts
// /api/account.api.service.ts
import { DateVO } from '@fintech/shared';

import { BaseApiService ,ServiceValidationError } from '@/src/shared/services';

import { Account } from '../../schemas';

import type {
  AccountApiData ,
  AccountFilterApiData ,
  AccountPersistApiData,
} from './types';

import { AccountTypesMap } from '../../enum';

export class AccountApiService extends BaseApiService<AccountApiData, Account, AccountPersistApiData>{
  constructor() {
    super('accounts');
  }
  protected toData(data: AccountApiData): Account {
    return Account.tryCreate({
      id: data.id,
      icon: data.icon,
      type: data.type,
      name: data.name,
      color: data.color,
      agency: data.agency,
      isActive: data.is_active,
      description: data.description,
      accountNumber: data.account_number,
      financialInstitution: data.financial_institution,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): AccountFilterApiData {
    const name = this.getFilterField(params, 'name');
    const agency = this.getFilterField(params, 'agency');
    const account_number = this.getFilterField(params, 'accountNumber');
    const financial_institution = this.getFilterField(params, 'financialInstitution');
    const is_active = this.getFilterField(params, 'isActive');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
      ...(agency ? { agency } : {}),
      ...(account_number ? { account_number } : {}),
      ...(financial_institution ? { financial_institution } : {}),
      ...(is_active ? { is_active: is_active === 'true' } : {}),
    }
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): AccountPersistApiData {
    const icon = this.optionalString(body, 'icon', options);
    const typeValue = this.requiredString(body, 'type');
    const type = Object.values(AccountTypesMap).find((value) => value === typeValue);
    if (!type) {
      throw new ServiceValidationError('type must be a supported account type.');
    }
    const name = this.requiredString(body, 'name');
    const color = this.optionalString(body, 'color', options);
    const agency = this.optionalString(body, 'agency', options);
    const is_active = body['is_active'] === undefined ? true : Boolean(body['is_active']);
    const description = this.optionalString(body, 'description', options);
    const account_number = this.optionalString(body, 'account_number', options);
    const financial_institution = this.optionalString(body, 'financial_institution', options);

    return  {
      ...(icon === undefined ? {} : { icon }),
      name,
      type,
      ...(agency === undefined ? {} : { agency }),
      ...(color === undefined ? {} : { color }),
      is_active,
      ...(account_number === undefined ? {} : { account_number }),
      ...(financial_institution === undefined ? {} : { financial_institution }),
      ...(description === undefined ? {} : { description }),
    };
  }
}

export const accountApiService = new AccountApiService();
```
###### /bff
```ts
// /bff/index.ts
export { accountBffService } from './account.bff.service';
export type { TAccountFilter,TAccountPersist } from './types';
```
```ts
// /bff/types.ts
import type { TBaseFilter } from '@fintech/ui';

import { AccountTypesEnum } from '../../enum';

export type TAccountFilter = TBaseFilter & {
  name?: string;
  agency?: string;
  isActive?: boolean;
  accountNumber?: string;
  financialInstitution?: string;
}

export type TAccountPersist = {
  id?: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  isActive: boolean;
  description?: string;
  accountNumber?: string;
  financialInstitution?: string;
}
```

```ts
// /bff/account.bff.service.ts
import { BaseBffService } from '@/src/shared/services';

import { Account } from '../../schemas';
import { TAccountFilter, TAccountPersist } from './types';

export class AccountBffService extends BaseBffService<Account, Omit<TAccountPersist, 'id'>, TAccountFilter> {
  constructor() {
    super('accounts');
  }

  protected toFilter(filters?: TAccountFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }
    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
      ...(filters.name ? { name: filters.name } : {}),
      ...(filters.agency ? { agency: filters.agency } : {}),
      ...(filters.isActive !== undefined ? { is_active: filters.isActive } : {}),
      ...(filters.accountNumber ? { account_number: filters.accountNumber } : {}),
      ...(filters.financialInstitution ? { financial_institution: filters.financialInstitution } : {}),
    };
  }

  protected toPersist(data: Omit<TAccountPersist, 'id'>): Record<string, unknown> {
    return {
      icon: data?.icon,
      type: data?.type,
      name: data?.name,
      color: data?.color,
      agency: data?.agency,
      is_active: data?.isActive,
      description: data?.description,
      account_number: data?.accountNumber,
      financial_institution: data?.financialInstitution,
    }
  }
}

export const accountBffService = new AccountBffService();
```

#### - Uma pasta `hooks` contendo os seguintes arquivos:
  - `index.ts` exportando todos os hooks do módulo.
  - Um arquivo para cada hook do módulo, com o nome do hook com a Primeira Letra em minusculo seguindo da grafia use-{nome do modulo}.ts.
##### Exemplo:
```ts
// index.ts
export { useAccounts } from './use-accounts';
```

```ts
// use-accounts.ts
'use client';
import { useCallback ,useState } from 'react';

import { TPaginatedMeta } from '@fintech/shared';
import { useLoading ,useAlert ,TAlertActionOptions } from '@fintech/ui';
import { Account } from '../schemas';
import { TAccountFilter ,TAccountPersist, accountBffService } from '../services/bff';

type UseAccountsResult = {
  meta: TPaginatedMeta | undefined;
  items: Array<Account>;
  remove: (identifier: string, options?: TAlertActionOptions) => Promise<{ message: string } | undefined>;
  refresh: () => Promise<void>;
  persist: (item: TAccountPersist, options?: TAlertActionOptions) => Promise<Account | { message: string } | undefined>;
  goToPage: (page: number, params?: TAccountFilter, options?: TAlertActionOptions) => Promise<void>;
  fetchList: (params?: TAccountFilter, options?: TAlertActionOptions) => Promise<{ items: Array<Account>, meta: TPaginatedMeta | undefined }>;
  fetchItem: (identifier: string, options?: TAlertActionOptions) => Promise<Account | undefined>;
  isLoading: boolean;
};

const messagePrefix = 'account';

export default function useAccounts(): UseAccountsResult {
  const { execute, isLoading } = useLoading();
  const { executeServiceAlert } = useAlert();

  const [meta, setMeta] = useState<TPaginatedMeta | undefined>(undefined);
  const [items, setItems] = useState<Array<Account>>([]);

  const fetchList = useCallback(async (params?: TAccountFilter, options?: TAlertActionOptions): Promise<{ items: Array<Account>, meta: TPaginatedMeta | undefined }> => {
    return await execute(async () => {
      const response = await accountBffService.fetchList({
        ...params,
        ...(params?.page && !params?.limit ? { limit: '10' } : {}),
      });
      executeServiceAlert({
        isOk: response.isOk,
        type: 'list',
        alert: options?.alert,
        defaultAlert: 'error',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });

      const instance = response.instance;
      if (!instance) {
        return {
          items: [],
          meta: undefined,
        };
      }

      if (Array.isArray(instance)) {
        setItems(instance);
        return {
          items: instance,
          meta: undefined,
        };
      }
      setMeta(instance.meta);
      setItems(instance.items);
      return {
        items: instance.items,
        meta: instance.meta,
      };
    })
  }, [execute, executeServiceAlert]);

  const clampPage = useCallback((page: number, totalPages: number) => {
    return Math.min(Math.max(page, 1), Math.max(totalPages, 1));
  }, []);

  const goToPage = useCallback(async (
    page: number,
    params?: TAccountFilter,
    options?: TAlertActionOptions,
  ) => {
    const targetPage = clampPage(page, meta?.total_pages ?? 1);

    if (targetPage === meta?.current_page || isLoading) {
      return;
    }

    await fetchList({ ...params, page: page.toString() }, options);
  }, [clampPage, fetchList, isLoading, meta?.current_page, meta?.total_pages]);

  const refresh = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await fetchList();
  }, [fetchList, isLoading]);


  const create = useCallback(async (item: TAccountPersist, options?: TAlertActionOptions): Promise<Account | undefined> => {
    return execute(async () => {
      const response = await accountBffService.create(item);
      executeServiceAlert({
        isOk: response.isOk,
        type: 'create',
        alert: options?.alert,
        defaultAlert: 'both',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });
      if (response.isOk) {
        await refresh();
      }
      return response.instance;
    });
  }, [execute, executeServiceAlert, refresh]);

  const update = useCallback(async (item: TAccountPersist, options?: TAlertActionOptions): Promise<{message: string} | undefined> => {
    const identifier = item.id;
    if (!identifier) {
      executeServiceAlert({
        isOk: false,
        type: 'update',
        alert: options?.alert,
        defaultAlert: 'error',
        errorMessage: options?.errorMessage ?? 'account.errors.no_id',
        messagePrefix,
        successMessage: options?.successMessage,
      });
      return;
    }

    return execute(async () => {
      const response = await accountBffService.update(identifier, item);
      executeServiceAlert({
        isOk: response.isOk,
        type: 'update',
        alert: options?.alert,
        defaultAlert: 'both',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });
      if (response.isOk) {
        await refresh();
      }
      return response.instance;
    });
  }, [execute, executeServiceAlert, refresh]);

  const persist = useCallback(async (item: TAccountPersist, options?: TAlertActionOptions) => {
    return item.id ? update(item, options) : create(item, options);
  }, [create, update]);

  const remove = useCallback(async (identifier: string, options?: TAlertActionOptions): Promise<{message: string} | undefined> => {
    return execute(async () => {
      const response = await accountBffService.delete(identifier);
      executeServiceAlert({
        isOk: response.isOk,
        type: 'delete',
        alert: options?.alert,
        defaultAlert: 'both',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });
      if (response.isOk) {
        await refresh();
      }
      return response.instance;
    });
  }, [execute, executeServiceAlert, refresh]);

  const fetchItem = useCallback(async (identifier: string, options?: TAlertActionOptions): Promise<Account | undefined> => {
    return await execute(async () => {
      const response = await accountBffService.fetchItem(identifier);
      executeServiceAlert({
        isOk: response.isOk,
        type: 'item',
        alert: options?.alert,
        defaultAlert: 'error',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });
      return response.instance;
    });
  }, [execute, executeServiceAlert]);

  return {
    meta,
    items,
    remove,
    refresh,
    persist,
    goToPage,
    fetchList,
    fetchItem,
    isLoading,
  }
}
```

#### - Uma pasta `components` contendo os seguintes arquivos:
  - `index.ts` exportando todos os componentes do módulo.
  - Um pasta para cada componente do módulo, com o nome da função daquele componente e dentro dela um arquivo com o nome do Múdulo em maiusculo seguido em camel case do nome da função seguido de um arquivo  `index.ts` exportando ela.
##### Exemplo:
```ts
// /components/list/index.ts
export { default } from './AccountList';
```

```tsx
// /components/list/AccountList.tsx
'use client';

import { Badge ,Icon ,Text } from '@fintech/ui';

import { Account } from '../../schemas';
import { pickSmartIconColor } from '@/src/shared/temp-colors';

type AccountListProps = {
  items: Array<Account>;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
}

export default function AccountList({
  items,
  onEdit,
  onDelete,
}: AccountListProps) {
  if(items.length === 0) {
    return (
      <div>
        <Text>account.list.empty</Text>
      </div>
    )
  }

  return (
    <ul className="space-y-3">
      {items.map((account) => (
        <li
          key={account.id}
          className="flex items-center justify-between gap-4 rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] px-4 py-3 shadow-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: account.color ?? '#6366f1' }}
            >
              {account.icon ? (
                <Icon icon={account.icon} className="size-4" style={{ backgroundColor: account.color ?? '#6366f1' }} />
              ) : (
                <span
                  className="text-xs font-bold"
                  style={{ color: pickSmartIconColor(account.color ?? '#6366f1') }}
                >
                  {account.name[0]?.toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate font-medium text-[color:var(--app-text,#0f172a)]">
                {account.name}
                {account.financialInstitution ? (
                  <Text size="sm" className="truncate text-sm text-[color:var(--app-text-muted,#64748b)]">{account.financialInstitution}</Text>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge tone="neutral" variant="solid" size="lg">
              {`account.type.${account.type.toLocaleLowerCase()}`}
            </Badge>
            <Icon icon="edit" onClick={() => onEdit(account)} className="cursor-pointer transition-colors text-[color:var(--app-warning-strong,#92400e)] hover:bg-[color:var(--app-warning-soft,rgba(217,119,6,0.10))]" />
            <Icon icon="trash" onClick={() => onDelete(account)} className="cursor-pointer transition-colors text-[color:var(--app-negative-strong,#991b1b)] hover:bg-[color:var(--app-negative-soft,rgba(220,38,38,0.10))]" />
          </div>
        </li>
      ))}
    </ul>
  );
}
```

```ts
// /components/form/index.ts
export { default } from './AccountForm';
```

```tsx
// /components/form/AccountForm.ts
'use client';
import { useCallback ,useMemo } from 'react';

import { useAlert, Form, type FormProps, type FormValidation } from '@fintech/ui';

import { Account } from '../../schemas';
import type { TAccountPersist } from '../../services/bff';
import { AccountTypesList } from '@/src/modules/account/enum';

type AccountFormProps = {
  item?: Account;
  onSubmit: (item: TAccountPersist) => void;
  onCancel: () => void;
}

export default function AccountForm({ item, onSubmit, onCancel }: AccountFormProps) {
  const { showAlert } = useAlert();

  const initialValues: Record<string, string> = useMemo(() => ({
    icon: item?.icon ?? '',
    name: item?.name ?? '',
    type: item?.type ?? '',
    color: item?.color ?? '',
    agency: item?.agency ?? '',
    description: item?.description ?? '',
    accountNumber: item?.accountNumber ?? '',
    financialInstitution: item?.financialInstitution ?? '',
  }), [item]);

  const fields: FormProps['fields'] = useMemo(() => [
    {
      type: 'text',
      name: 'name',
      label: 'account.form.name.label',
      placeholder: 'account.form.name.placeholder',
      required: true,
      value: initialValues.name ?? '',
    },
    {
      type: 'select',
      name: 'type',
      label: 'account.form.type.label',
      placeholder: 'account.form.type.placeholder',
      required: true,
      value: initialValues.type ?? '',
      options: AccountTypesList.map((type) => ({
        value: type,
        label: `account.type.${type.toLowerCase()}`,
      })),
    },
    {
      type: 'description',
      value: initialValues.description ?? '',
      required: false,
      presentation: {
        minLength: 0
      }
    },
    {
      type: 'text',
      name: 'financialInstitution',
      label: 'account.form.financial_institution.label',
      placeholder: 'account.form.financial_institution.placeholder',
      required: false,
      value: initialValues.financial_institution ?? '',
    },
    {
      type: 'text',
      name: 'agency',
      label: 'account.form.agency.label',
      placeholder: 'account.form.agency.placeholder',
      required: false,
      value: initialValues.agency ?? '',
    },
    {
      type: 'text',
      name: 'accountNumber',
      label: 'account.form.account_number.label',
      placeholder: 'account.form.account_number.placeholder',
      required: false,
      value: initialValues.account_number ?? '',
    },
    {
      type: 'color',
      name: 'color',
      label: 'account.form.color.label',
      placeholder: 'account.form.color.placeholder',
      required: false,
      value: initialValues.color ?? '',
    },
    {
      type: 'icon-combobox',
      name: 'icon',
      label: 'account.form.icon.label',
      placeholder: 'account.form.icon.placeholder',
      required: false,
      value: initialValues.icon ?? '',
    },

  ], [initialValues]);

  const handleOnSuccess = useCallback((data: Record<string, string>) => {
    const { name, type } = data;
    if(!name?.trim() || !type?.trim()) {
      showAlert({
        variant: 'error',
        message: 'form.validation.required',
        position: 'top-right',
      });
      return;
    }
    onSubmit({
      id: item?.id,
      icon: data.icon,
      type: type as TAccountPersist['type'],
      name,
      color: data.color,
      agency: data.agency,
      isActive: typeof item?.isActive === 'boolean' ? item.isActive : true,
      description: data.description,
      accountNumber: data.accountNumber,
      financialInstitution: data.financialInstitution,
    })

  }, [item, onSubmit, showAlert]);

  const handleOnError = useCallback((validation: FormValidation) => {
    showAlert({
      variant: 'error',
      message: validation.errorMessage ?? 'account.errors.input',
      position: 'top-right',
    });
  }, [showAlert]);

  return (
    <Form
      fields={fields}
      layout={{
        cols: 2,
        fields: [
          { name: 'name', span: 2 },
          { name: 'type', span: 2 },
          { name: 'description', span: 2 },
          { name: 'financialInstitution', span: 2 },
          { name: 'agency', span: 1 },
          { name: 'accountNumber', span: 1 },
          { name: 'color', span: 1 },
          { name: 'icon', span: 1 },

        ]
      }}
      actions={{
        justify: 'end',
        submit: {
          children: 'form.action.save',
        },
        cancel: {
          children: 'form.action.cancel',
          onClick: onCancel,
        },
      }}
      onSuccess={handleOnSuccess}
      onError={handleOnError}
      className="space-y-4"
      initialValues={initialValues}
    />
  )
}
```

```ts
// /components/index.ts
export { default as AccountForm } from './form';
export { default as AccountList } from './list';
```

#### - Uma pasta `pages` contendo os seguintes arquivos:
  - `index.ts` exportando todas as páginas do módulo.
  - Um arquivo para cada página do módulo, com o nome da página com a Primeira Letra em maiúsculo com camel case Seguido de Page: Exemplo AccountPage.tsx.

##### Exemplo: 
```ts
// index.ts
export { AccountPage } from './AccountPage';
```

```tsx
// AccountPage.tsx
'use client';
import { useCallback ,useEffect } from 'react';
import { Button ,Pagination ,Text ,useModal } from '@fintech/ui';

import { Delete } from '@/src/components';

import { useAccounts } from '../hooks';
import { Account } from '../schemas';
import { AccountForm, AccountList } from '../components';
import type { TAccountPersist } from '../services/bff';


export default function AccountPage() {
  const { modal, openModal, closeModal } = useModal();
  const { meta, isLoading, items, fetchList, persist, goToPage, remove } = useAccounts();

  const handleDelete = useCallback(async (identifier: string) => {
    await remove(identifier);
    closeModal();
  }, [remove, closeModal]);

  const openModalDelete = (item: Account) => {
    openModal({
      title: `account.delete.confirm, {name: ${item.name}}`,
      children: <Delete identifier={item.id} onClose={closeModal} onSubmit={handleDelete} />,
  });
  }

  const handleSubmit = useCallback(async (item: TAccountPersist) => {
    await persist(item);
    closeModal();
  }, [persist, closeModal]);

  const openModalForm = (item?: Account) => {
    openModal({
      title: item?.id ? `account.edit.title, {name: ${item.name}}` : 'account.create.title',
      children: <AccountForm key={item?.id ?? 'new'} item={item} onSubmit={handleSubmit} onCancel={closeModal} />,
  });
  }

  useEffect(() => {
    void fetchList({ page: '1' });
  }, [fetchList]);

  return (
    <div className="w-full">
    <div className="mb-6 flex items-center justify-between">
    <Text as="h1" color="text-[color:var(--app-text-strong,#020617)]" className="text-2xl font-bold">account.title</Text>
    <Button onClick={() => openModalForm()}>account.create.title</Button>
  </div>
  {isLoading ? (
    <Text className="text-[color:var(--app-text-muted,#64748b)]">account.list.loading</Text>
  ) : (
    <>
      <AccountList
        items={items}
    onEdit={openModalForm}
    onDelete={openModalDelete}
    />
    {meta && items.length && (
      <div className="mt-5 sm:mt-6">
      <Pagination
        isLoading={isLoading}
      totalPages={meta.total_pages}
      currentPage={meta.current_page}
      onPageChange={(page) => goToPage(page)}
      />
      </div>
    )}
    </>
  )}
  {modal}
  </div>
)
}
```


#### - Uma pasta `locales` contendo os seguintes arquivos:
  - Um arquivo para cada idioma suportado pelo módulo, com o nome do idioma em minúsculo seguido da grafia sendo um arquivo .json.
  - Um arquivo `index.ts` exportando todos os idiomas do módulo.
  - Os idiomas suportados na aplicação são: `pt-br`, `en-us`, `es-es`.

##### Exemplo:
`en-US.json`
```json
{
  "account": {
    "title": "Accounts",
    "list": {
      "empty": "No accounts found.",
      "loading": "Loading accounts..."
    },
    "type": {
      "other": "Other",
      "checking": "Checking",
      "savings": "Savings",
      "cash": "Cash",
      "investment": "Investment"
    },
    "form": {
      "name": {
        "label": "Account Name",
        "placeholder": "Enter the account name"
      },
      "type": {
        "label": "Account Type",
        "placeholder": "Select the account type"
      },
      "financial_institution": {
        "label": "Financial Institution",
        "placeholder": "Enter the financial institution"
      },
      "agency": {
        "label": "Agency",
        "placeholder": "Enter the agency"
      },
      "account_number": {
        "label": "Account Number",
        "placeholder": "Enter the account number"
      },
      "color": {
        "label": "Color",
        "placeholder": "Select a color"
      },
      "icon": {
        "label": "Icon",
        "placeholder": "Select an icon"
      }
    },
    "delete": {
      "confirm": "Are you sure you want to delete the account {{name}}?",
      "success": "Account deleted successfully.",
      "error": "An error occurred while deleting the account. Please try again."
    },
    "create": {
      "title": "New Account",
      "action": "New Account",
      "success": "Account created successfully.",
      "error": "An error occurred while creating the account. Please try again."
    },
    "edit": {
      "title": "Edit Account"
    },
    "errors": {
      "no_id": "Account ID is required.",
      "input": "Invalid input. Please check the fields and try again."
    }
  }
}
```
`es-UE.json`
```json
{
  "account": {
    "title": "Cuentas",
    "list": {
      "empty": "No accounts found.",
      "loading": "Cargando cuentas..."
    },
    "type": {
      "other": "Otro",
      "checking": "Cuenta corriente",
      "savings": "Cuenta de ahorro",
      "cash": "Efectivo",
      "investment": "Inversión"
    },
    "form": {
      "name": {
        "label": "Nombre de la cuenta",
        "placeholder": "Introduce el nombre de la cuenta"
      },
      "type": {
        "label": "Tipo",
        "placeholder": "Selecciona un tipo"
      },
      "financial_institution": {
        "label": "Institución Financiera",
        "placeholder": "Introduce la institución financiera"
      },
      "agency": {
        "label": "Agencia",
        "placeholder": "Introduce la agencia"
      },
      "account_number": {
        "label": "Número de cuenta",
        "placeholder": "Introduce el número de cuenta"
      },
      "color": {
        "label": "Color",
        "placeholder": "Selecciona un color"
      },
      "icon": {
        "label": "Icono",
        "placeholder": "Selecciona un icono"
      }
    },
    "delete": {
      "confirm": "¿Estás seguro de que deseas eliminar la cuenta {{name}}?",
      "success": "Cuenta eliminada con éxito.",
      "error": "Ocurrió un error al eliminar la cuenta. Por favor, inténtalo de nuevo."
    },
    "create": {
      "title": "Nueva Cuenta",
      "action": "Nueva Cuenta",
      "success": "Cuenta creada con éxito.",
      "error": "Ocurrió un error al crear la cuenta. Por favor, inténtalo de nuevo."
    },
    "edit": {
      "title": "Editar Cuenta"
    },
    "errors": {
      "no_id": "Se requiere el ID de la cuenta.",
      "input": "Entrada no válida. Por favor, verifica los campos e inténtalo de nuevo."
    }
  }
}
```
`pt-BR.json`
```json
{
  "account": {
    "title": "Contas",
    "list": {
      "empty": "Nenhuma conta encontrada.",
      "loading": "Carregando contas..."
    },
    "type": {
      "other": "Outro",
      "checking": "Conta corrente",
      "savings": "Conta de poupança",
      "cash": "Dinheiro",
      "investment": "Investimento"
    },
    "form": {
      "name": {
        "label": "Nome da conta",
        "placeholder": "Digite o nome da conta"
      },
      "type": {
        "label": "Tipo",
        "placeholder": "Selecione um tipo"
      },
      "financial_institution": {
        "label": "Instituição Financeira",
        "placeholder": "Digite a instituição financeira"
      },
      "agency": {
        "label": "Agência",
        "placeholder": "Digite a agência"
      },
      "account_number": {
        "label": "Número da conta",
        "placeholder": "Digite o número da conta"
      },
      "color": {
        "label": "Cor",
        "placeholder": "Selecione uma cor"
      },
      "icon": {
        "label": "Ícone",
        "placeholder": "Selecione um ícone"
      },
      "error": "Entrada inválida. Por favor, verifique os campos e tente novamente."
    },
    "delete": {
      "confirm": "Você tem certeza de que deseja excluir a conta {{name}}?",
      "success": "Conta excluída com sucesso.",
      "error": "Ocorreu um erro ao excluir a conta. Por favor, tente novamente."
    },
    "create": {
      "title": "Nova Conta",
      "action": "Nova Conta",
      "success": "Conta criada com sucesso.",
      "error": "Ocorreu um erro ao criar a conta. Por favor, tente novamente."
    },
    "edit": {
      "title": "Editar Conta"
    },
    "errors": {
      "no_id": "O ID da conta é obrigatório.",
      "input": "Entrada inválida. Por favor, verifique os campos e tente novamente."
    }
  }
}
```
`index.ts`
```ts
import enUS from './en-US.json';
import esUE from './es-UE.json';
import ptBR from './pt-BR.json';

import type { TLocalesFiles } from '@fintech/ui';

export const accountLocales: TLocalesFiles = {
  'en-US': enUS,
  'es-UE': esUE,
  'pt-BR': ptBR,
}
```

#### Um Arquivo `index.ts` na raiz do módulo exportando sómente os arquivos habilitados para serem consumidos.
##### Exemplo:
```ts
export { useAccounts } from './hooks';
export { accountLocales } from './locales';
export { AccountPage } from './pages';
export { Account } from './schemas';
export { accountApiService } from './services/api';
```

### - Rotas api:  Após a criação do módulo, deve ser criado os arquivos relascionados as rotas caso já exista ele deve ser editado.
#### Este arquivo deve ficar em /app/api/{nome do modulo}/route.ts
#### Exemplo: 
```ts
// /app/api/account/route.ts
import { NextRequest ,NextResponse } from 'next/server';

import { accountApiService } from '@/src/modules/account';

import { requestService } from '@/src/shared/request/service';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await accountApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch accounts.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await accountApiService.create(token, await requestService.readJsonObject(request));
  }, 'Could not create account.');
}
```

```ts
// /app/api/account/[identifier]/route.ts
import { NextRequest, NextResponse } from 'next/server';

import { accountApiService } from '@/src/modules/account';

import { requestService } from '@/src/shared/request';

type AccountRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: AccountRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await accountApiService.delete(token, identifier);
  }, 'Could not delete account.');
}

export async function PUT(
  request: NextRequest,
  context: AccountRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await accountApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update account.');
}
```

### Páginas: Após a criação do módulo, deve ser criado os arquivos relascionados as páginas caso já exista ele deve ser editado.
#### Este arquivo deve ficar em /app/(protected)/{nome do modulo}/page.tsx
##### Exemplo:
```tsx
import { AccountPage } from '@/src/modules/account';

export default function AccountRouterPage() {
  return <AccountPage />
}
```

### Locales: Após a criação do módulo, deve adicionar as locales no arquivo layout.tsx em /app
#### Exemplo:
```tsx
...
const locales: Array<TLocalesFiles> = [
  { "en-US": enUS, "es-UE": esUE, "pt-BR": ptBR },
  authLocales,
  accountLocales,
  payerLocales
];
...
```