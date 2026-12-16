'use client';
import { useCallback ,useMemo } from 'react';

import { Money } from '@fintech/shared';
import { Form ,useAlert ,type FormProps ,type FormValidation } from '@fintech/ui';

import { CreditCardBrandsList } from '../../enum';
import { CreditCard } from '../../schemas';

import type { TCreditCardPersist } from '../../services/bff';

type CreditCardFormProps = {
  item?: CreditCard;
  onSubmit: (item: TCreditCardPersist) => void;
  onCancel: () => void;
}

export default function CreditCardForm({ item, onSubmit, onCancel }: CreditCardFormProps) {
  const { showAlert } = useAlert();

  const initialValues: Record<string, string> = useMemo(() => ({
    icon: item?.icon ?? '',
    name: item?.name ?? '',
    color: item?.color ?? '',
    brand: item?.brand ?? '',
    limit: item?.limit?.toFixed(2) ?? '',
    dueDay: item?.dueDay?.toString() ?? '',
    description: item?.description ?? '',
    closingDay: item?.closingDay?.toString() ?? '',
    lastFourDigits: item?.lastFourDigits ?? '',
  }), [item]);

  // `initialValues` é sempre montado com strings, então os `?? ''` são defesa de
  // tipo (`noUncheckedIndexedAccess`) que nunca executam em runtime.
  /* istanbul ignore next */
  const fields: FormProps['fields'] = useMemo(() => [
    {
      type: 'text',
      name: 'name',
      label: 'card.form.name.label',
      placeholder: 'card.form.name.placeholder',
      required: true,
      value: initialValues.name ?? '',
    },
    {
      type: 'select',
      name: 'brand',
      label: 'card.form.brand.label',
      placeholder: 'card.form.brand.placeholder',
      required: true,
      value: initialValues.brand ?? '',
      options: CreditCardBrandsList.map((brand) => ({
        value: brand,
        label: `card.brand.${brand.toLowerCase()}`,
      })),
    },
    {
      type: 'text',
      name: 'lastFourDigits',
      label: 'card.form.last_four_digits.label',
      placeholder: 'card.form.last_four_digits.placeholder',
      required: false,
      value: initialValues.lastFourDigits ?? '',
      presentation: {
        minLength: 4,
        maxLength: 4,
      },
    },
    {
      type: 'text',
      name: 'dueDay',
      label: 'card.form.due_day.label',
      placeholder: 'card.form.due_day.placeholder',
      required: true,
      value: initialValues.dueDay ?? '',
    },
    {
      type: 'text',
      name: 'closingDay',
      label: 'card.form.closing_day.label',
      placeholder: 'card.form.closing_day.placeholder',
      required: true,
      value: initialValues.closingDay ?? '',
    },
    {
      type: 'money',
      name: 'limit',
      label: 'card.form.limit.label',
      placeholder: 'card.form.limit.placeholder',
      required: true,
      value: initialValues.limit ?? '',
    },
    {
      type: 'color',
      name: 'color',
      label: 'card.form.color.label',
      placeholder: 'card.form.color.placeholder',
      required: true,
      value: initialValues.color ?? '',
    },
    {
      type: 'icon-combobox',
      name: 'icon',
      label: 'card.form.icon.label',
      placeholder: 'card.form.icon.placeholder',
      required: false,
      value: initialValues.icon ?? '',
    },
    {
      type: 'description',
      name: 'description',
      label: 'card.form.description.label',
      placeholder: 'card.form.description.placeholder',
      required: false,
      value: initialValues.description ?? '',
      presentation: {
        minLength: 0,
      },
    },
  ], [initialValues]);

  const handleOnSuccess = useCallback((data: Record<string, string>) => {
    const { name, brand, dueDay, closingDay } = data;
    if (!name?.trim() || !brand?.trim() || !dueDay?.trim() || !closingDay?.trim()) {
      showAlert({
        variant: 'error',
        message: 'form.validation.required',
        position: 'top-right',
      });
      return;
    }

    const limitValue = data.limit ? Money.tryCreate(data.limit).instance?.valueNumber : undefined;
    const limit = limitValue !== undefined && !Number.isNaN(limitValue) ? limitValue : undefined;

    onSubmit({
      id: item?.id,
      icon: data.icon,
      name,
      brand: brand as TCreditCardPersist['brand'],
      limit,
      color: data.color,
      dueDay: parseInt(dueDay, 10),
      isActive: typeof item?.isActive === 'boolean' ? item.isActive : true,
      closingDay: parseInt(closingDay, 10),
      description: data.description,
      lastFourDigits: data.lastFourDigits,
    });
  }, [item, onSubmit, showAlert]);

  const handleOnError = useCallback((validation: FormValidation) => {
    showAlert({
      variant: 'error',
      message: validation.errorMessage ?? 'card.errors.input',
      position: 'top-right',
    });
  }, [showAlert]);

  return (
    <Form
      fields={fields}
      layout={{
        cols: 2,
        fields: [
          { name: 'name', span: 1 },
          { name: 'brand', span: 1 },
          { name: 'dueDay', span: 1 },
          { name: 'closingDay', span: 1 },
          { name: 'limit', span: 1 },
          { name: 'lastFourDigits', span: 1 },
          { name: 'color', span: 1 },
          { name: 'icon', span: 1 },
          { name: 'description', span: 2 },
        ],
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
      onError={handleOnError}
      onSuccess={handleOnSuccess}
      className="space-y-4"
      initialValues={initialValues}
    />
  );
}