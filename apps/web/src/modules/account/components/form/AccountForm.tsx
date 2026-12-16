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
    account_number: item?.accountNumber ?? '',
    financial_institution: item?.financialInstitution ?? '',
  }), [item]);

  // `initialValues` é sempre montado com strings, então os `?? ''` são defesa de
  // tipo (`noUncheckedIndexedAccess`) que nunca executam em runtime.
  /* istanbul ignore next */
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