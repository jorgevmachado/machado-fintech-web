'use client';

import { useCallback, useMemo } from 'react';

import { DateVO, Money } from '@fintech/shared';
import {
  Form,
  useAlert,
  useUser,
  type BaseInputOptions,
  type FormProps,
  type FormValidation,
} from '@fintech/ui';

import { objToReceiptData } from '../../services/api';

import type { TUser } from '@/src/modules/auth';
import type { ReceiptData, TReceiptPersist } from '../../schemas';

type ReceiptFormProps = {
  item: TReceiptPersist;
  onSubmit: (values: TReceiptPersist, data: ReceiptData) => void;
  onCancel: () => void;
  subcategoryOptions: Array<BaseInputOptions>;
};

/** `Date` → `YYYY-MM-DD`, o formato que o campo de data do form espera. */
function toInputDate(value?: Date): string {
  return value ? DateVO.format.dateToDateString(value) ?? '' : '';
}

export default function ReceiptForm({
  item,
  onSubmit,
  onCancel,
  subcategoryOptions,
}: ReceiptFormProps) {
  const { showAlert } = useAlert();
  const { user } = useUser<TUser>();

  const initialValues = useMemo(() => {
    // O `payer` costuma vir vazio da extração e é obrigatório na API: cai no
    // nome do usuário logado, mesma regra do formulário de confirmação.
    const payer = item.payer && item.payer !== '' ? item.payer : user?.name;

    return {
      id: item.id,
      fine: String(item.fine ?? ''),
      payer: payer ?? '',
      barcode: String(item.barcode ?? ''),
      due_date: toInputDate(item.due_date),
      discount: String(item.discount ?? ''),
      interest: String(item.interest ?? ''),
      subcategory_id: item.subcategory_id,
      description: String(item.description ?? ''),
      beneficiary: String(item.beneficiary ?? ''),
      paid_amount: item.paid_amount?.toFixed(2) ?? '',
      payment_date: toInputDate(item.payment_date),
      total_charges: String(item.total_charges ?? ''),
      authentication: String(item.authentication ?? ''),
      transaction_id: String(item.transaction_id ?? ''),
      effective_payer: String(item.effective_payer ?? ''),
      document_amount: item.document_amount?.toFixed(2) ?? '',
      source_institution: String(item.source_institution ?? ''),
      destination_institution: String(item.destination_institution ?? ''),
    };
  }, [item, user?.name]);

  const fields: FormProps['fields'] = useMemo(() => {
    const paymentDate = initialValues.payment_date || undefined;
    // `toFixed(2)` sempre devolve algo ("0.00" quando zerado), então a
    // comparação é numérica: o campo começa vazio quando não há valor extraído.
    const paidAmount =
      !initialValues.paid_amount || Number(initialValues.paid_amount) === 0
        ? undefined
        : initialValues.paid_amount;

    return [
      {
        type: 'text',
        name: 'payer',
        label: 'receipt.payer.label',
        placeholder: 'receipt.payer.placeholder',
        value: initialValues.payer,
      },
      {
        type: 'autocomplete',
        name: 'subcategory_id',
        label: 'category.form.name.label',
        options: subcategoryOptions.map((option) => ({
          key: option.value,
          label: option.label,
          value: option.value,
        })),
        placeholder: 'category.form.name.placeholder',
        required: true,
        value: initialValues.subcategory_id,
      },
      {
        type: 'text',
        name: 'beneficiary',
        label: 'receipt.beneficiary.name.label',
        placeholder: 'receipt.beneficiary.name.placeholder',
        required: true,
        value: initialValues.beneficiary,
      },
      {
        type: 'text',
        name: 'source_institution',
        label: 'receipt.source_institution.label',
        placeholder: 'receipt.source_institution.placeholder',
        value: initialValues.source_institution,
        required: true,
      },
      {
        type: 'text',
        name: 'destination_institution',
        label: 'receipt.destination_institution.label',
        placeholder: 'receipt.destination_institution.placeholder',
        value: initialValues.destination_institution,
      },
      {
        type: 'date',
        name: 'payment_date',
        label: 'receipt.payment.date.label',
        placeholder: 'receipt.payment.date.placeholder',
        value: paymentDate ?? '',
        disabled: Boolean(paymentDate),
        required: true,
      },
      {
        type: 'money',
        name: 'paid_amount',
        label: 'receipt.paid_amount.label',
        placeholder: 'receipt.paid_amount.placeholder',
        value: paidAmount ?? '',
        required: true,
      },
      {
        type: 'description',
        name: 'description',
        value: initialValues.description,
        presentation: { minLength: 0 },
      },
    ];
  }, [
    initialValues.beneficiary,
    initialValues.description,
    initialValues.destination_institution,
    initialValues.paid_amount,
    initialValues.payer,
    initialValues.payment_date,
    initialValues.source_institution,
    initialValues.subcategory_id,
    subcategoryOptions,
  ]);

  /**
   * Só os campos editáveis sobrescrevem o item: o resto vem da extração e não
   * existe no formulário. O `paid_amount` passa por `Money` porque o campo
   * entrega a máscara digitada, não um número.
   */
  const handleOnSuccess = useCallback(
    (data: Record<string, string>) => {
      const next: TReceiptPersist = { ...item };

      if (data.payer) next.payer = data.payer;
      if (data.subcategory_id) next.subcategory_id = data.subcategory_id;
      if (data.description) next.description = data.description;
      if (data.beneficiary) next.beneficiary = data.beneficiary;
      if (data.source_institution) next.source_institution = data.source_institution;
      if (data.destination_institution) {
        next.destination_institution = data.destination_institution;
      }

      if (data.payment_date) {
        const validDate = new Date(data.payment_date);
        if (!isNaN(validDate.getTime())) {
          next.payment_date = validDate;
        } else {
          // O `objToReceiptData` logo abaixo converte a string crua e estouraria
          // com uma data malformada: o campo volta a ser o da extração original.
          delete data.payment_date;
        }
      }

      if (data.paid_amount) {
        const amount = Money.tryCreate(data.paid_amount).instance.valueNumber;
        // Inalcançável: `Money` só falha por locale desconhecido, e aqui ele usa o
        // default. Qualquer string vira número (sem dígitos → 0), então `amount`
        // nunca é `NaN`. A guarda fica como defesa contra uma mudança no VO.
        /* istanbul ignore next */
        if (!isNaN(amount)) {
          next.paid_amount = amount;
          data['paid_amount'] = amount.toString();
        }
      }

      onSubmit(next, objToReceiptData(data));
    },
    [item, onSubmit],
  );

  const handleOnError = useCallback(
    (validation: FormValidation) => {
      showAlert({
        variant: 'error',
        message: validation.errorMessage ?? 'receipt.form.validation.error',
        position: 'top-right',
      });
    },
    [showAlert],
  );

  return (
    <Form
      fields={fields}
      actions={{
        submit: { children: 'form.action.save', fullWidth: true },
        cancel: {
          children: 'form.action.cancel',
          fullWidth: true,
          onClick: () => onCancel(),
        },
      }}
      onError={handleOnError}
      onSuccess={handleOnSuccess}
      className="space-y-4"
      initialValues={initialValues}
    />
  );
}
