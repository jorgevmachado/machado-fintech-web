'use client';

import { useCallback, useMemo } from 'react';

import { Money } from '@fintech/shared';
import { Table, useUI, type TableProps } from '@fintech/ui';

import type { Subcategory } from '@/src/modules/category/schemas';
import type { Receipt, TReceiptPersist } from '../../schemas';

/** Linha da tabela: o item persistível mais o nome do arquivo, que não é persistível. */
type TReceiptListItem = TReceiptPersist & {
  file_name: string;
};

type ReceiptListProps = {
  items: Array<Receipt>;
  onEdit?: (item: TReceiptPersist) => void;
  onShow?: (item: TReceiptPersist) => void;
  onConfirm?: (item: TReceiptPersist) => void;
  subcategories: Array<Subcategory>;
};

/** Valor ausente da extração vira `--` na tela; a volta para o form limpa isso. */
const EMPTY_VALUE = '--';

function valueOrPlaceholder<T>(value: T | undefined): T | string {
  return value ?? EMPTY_VALUE;
}

export default function ReceiptList({
  items,
  onEdit,
  onShow,
  onConfirm,
  subcategories,
}: ReceiptListProps) {
  const { locale } = useUI();

  const data = useMemo(() => {
    return items
      .filter((receipt): receipt is Receipt & { data: NonNullable<Receipt['data']> } =>
        Boolean(receipt.data),
      )
      .map((receipt): TReceiptListItem => {
        const extracted = receipt.data;

        return {
          id: receipt.id,
          file_name: receipt.file_name,
          fine: extracted.fine.value,
          payer: valueOrPlaceholder(extracted.payer.value),
          barcode: extracted.barcode.value,
          due_date: extracted.due_date.value,
          discount: extracted.discount.value,
          interest: extracted.interest.value,
          subcategory_id: valueOrPlaceholder(extracted.category.value),
          description: extracted.description.value,
          paid_amount: extracted.paid_amount.value ?? 0,
          beneficiary: valueOrPlaceholder(extracted.beneficiary.value),
          payment_date: extracted.payment_date.value,
          total_charges: extracted.total_charges.value,
          authentication: extracted.authentication.value,
          transaction_id: extracted.transaction_id.value,
          effective_payer: extracted.effective_payer.value,
          document_amount: extracted.document_amount.value,
          source_institution: valueOrPlaceholder(extracted.source_institution.value),
          destination_institution: valueOrPlaceholder(
            extracted.destination_institution.value,
          ),
        };
      });
  }, [items]);

  /** A extração pode trazer o nome da subcategoria onde a API espera o id. */
  const getSubcategory = useCallback(
    (value: string) =>
      subcategories.find((item) => item.id === value) ??
      subcategories.find((item) => item.name === value),
    [subcategories],
  );

  const formatItem = useCallback(
    (item: TReceiptPersist): TReceiptPersist => ({
      ...item,
      payer: item.payer === EMPTY_VALUE ? '' : item.payer,
      barcode: item.barcode === EMPTY_VALUE ? '' : item.barcode,
      subcategory_id:
        item.subcategory_id === EMPTY_VALUE
          ? ''
          : getSubcategory(item.subcategory_id)?.id ?? '',
      beneficiary: item.beneficiary === EMPTY_VALUE ? '' : item.beneficiary,
      authentication: item.authentication === EMPTY_VALUE ? '' : item.authentication,
      transaction_id: item.transaction_id === EMPTY_VALUE ? '' : item.transaction_id,
      effective_payer: item.effective_payer === EMPTY_VALUE ? '' : item.effective_payer,
      source_institution:
        item.source_institution === EMPTY_VALUE ? '' : item.source_institution,
      destination_institution:
        item.destination_institution === EMPTY_VALUE ? '' : item.destination_institution,
    }),
    [getSubcategory],
  );

  const actions = useMemo(() => {
    const icons = [];

    if (onEdit) {
      icons.push({
        icon: 'edit',
        onClick: (item: TReceiptPersist) => onEdit(formatItem(item)),
      });
    }
    if (onShow) {
      icons.push({
        icon: 'show',
        onClick: (item: TReceiptPersist) => onShow(formatItem(item)),
      });
    }
    if (onConfirm) {
      icons.push({
        icon: 'confirm',
        onClick: (item: TReceiptPersist) => onConfirm(formatItem(item)),
        tone: 'success',
      });
    }

    if (icons.length === 0) {
      return undefined;
    }

    return {
      text: 'form.action.actions',
      icons,
    } as TableProps<TReceiptPersist>['actions'];
  }, [formatItem, onConfirm, onEdit, onShow]);

  return (
    <div className="max-w-full overflow-x-auto rounded-xl">
      <Table
        items={data}
        headers={[
          { value: 'file_name', label: 'receipt.file_name.label' },
          { value: 'payer', label: 'receipt.payer.label' },
          {
            value: 'subcategory_id',
            label: 'category.form.name.label',
            format: (value) => getSubcategory(value)?.name ?? '',
          },
          { value: 'beneficiary', label: 'beneficiary.name.label' },
          {
            value: 'payment_date',
            label: 'receipt.payment.date.label',
            format: (value) => (value ? new Date(value).toLocaleDateString() : ''),
          },
          {
            value: 'source_institution',
            label: 'receipt.payment.source_institution.label',
          },
          {
            value: 'destination_institution',
            label: 'receipt.payment.destination_institution.label',
          },
          {
            value: 'paid_amount',
            label: 'receipt.paid_amount.label',
            format: (value) => Money.tryCreate(value, { locale }).instance.formatted,
          },
        ]}
        actions={actions}
      />
    </div>
  );
}
