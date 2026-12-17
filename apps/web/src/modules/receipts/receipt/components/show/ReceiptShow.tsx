'use client';

import { useCallback, useMemo } from 'react';

import { DateVO, Money } from '@fintech/shared';
import { Text, useUI, type BaseInputOptions } from '@fintech/ui';

import type { TReceiptPersist } from '../../schemas';

type ReceiptShowProps = {
  item: TReceiptPersist;
  subcategoryOptionName: string;
};

const MONEY_KEYS = new Set([
  'fine',
  'discount',
  'interest',
  'paid_amount',
  'document_amount',
  'total_charge',
]);

const DATE_KEYS = new Set(['due_date', 'payment_date']);

/** Campos cujo rótulo não é `receipt.<campo>.label`. */
const LABEL_OVERRIDES: Record<string, string> = {
  beneficiary: 'finance.beneficiary.name.label',
  payment_date: 'finance.payment.date.label',
  source_institution: 'finance.payment.source_institution.label',
  destination_institution: 'finance.payment.destination_institution.label',
  subcategory_id: 'finance.category.name.label',
  description: 'form.label.description',
};

function formatLabel(key: string): string {
  return LABEL_OVERRIDES[key] ?? `receipt.${key}.label`;
}

export default function ReceiptShow({ item, subcategoryOptionName }: ReceiptShowProps) {
  const { locale } = useUI();

  const formatValue = useCallback(
    (key: string, value: string | number | Date | null | undefined): string => {
      if (MONEY_KEYS.has(key)) {
        return Money.tryCreate(Number(value ?? 0), { locale }).instance.formatted;
      }

      if (DATE_KEYS.has(key) && value) {
        return DateVO.format.date(String(value), locale);
      }

      if (key === 'subcategory_id') {
        return subcategoryOptionName;
      }

      if (!value) {
        return '--';
      }

      return value.toString();
    },
    [locale, subcategoryOptionName],
  );

  const list = useMemo(() => {
    const data: Array<BaseInputOptions> = [];

    Object.entries(item).forEach(([key, value]) => {
      if (key === 'id') {
        return;
      }
      data.push({ label: formatLabel(key), value: formatValue(key, value) });
    });

    // `description` é texto longo: vai sempre por último.
    return data.sort((left, right) => {
      if (left.label === 'form.label.description') return 1;
      if (right.label === 'form.label.description') return -1;
      return 0;
    });
  }, [formatValue, item]);

  return (
    <div>
      {list.map((entry) => (
        <div key={entry.label} className="flex flex-row">
          <Text weight="bold">{entry.label}</Text>
          <Text weight="bold">:&nbsp;</Text>
          <Text>{entry.value}</Text>
        </div>
      ))}
    </div>
  );
}
