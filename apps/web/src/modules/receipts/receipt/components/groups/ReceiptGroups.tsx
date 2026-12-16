'use client';

import { useMemo } from 'react';

import { Tabs } from '@fintech/ui';

import { ReceiptProcessingStatusMap } from '../../enum';

import { ReceiptList } from '../list';

import type { Subcategory } from '@/src/modules/category/schemas';
import type { Receipt, TReceiptPersist } from '../../schemas';

type ReceiptGroupsProps = {
  items: Array<Receipt>;
  onEdit?: (item: TReceiptPersist) => void;
  onShow?: (item: TReceiptPersist) => void;
  onConfirm?: (item: TReceiptPersist) => void;
  subcategories: Array<Subcategory>;
  defaultActiveTab?: string;
};

/**
 * Abas por status do OCR. Cada status só oferece as ações que fazem sentido:
 * recém-recebido pode ser editado/confirmado; em processamento, só visualizado.
 */
export default function ReceiptGroups({
  items,
  onEdit,
  onShow,
  onConfirm,
  subcategories,
  defaultActiveTab,
}: ReceiptGroupsProps) {
  const groups = useMemo(() => {
    const byStatus = (status: Receipt['status']) =>
      items.filter((receipt) => receipt.status === status);

    return [
      {
        type: ReceiptProcessingStatusMap.RECEIVED,
        items: byStatus(ReceiptProcessingStatusMap.RECEIVED),
        onEdit,
        onShow,
        onConfirm,
      },
      {
        type: ReceiptProcessingStatusMap.PROCESSED,
        items: byStatus(ReceiptProcessingStatusMap.PROCESSED),
        onShow,
      },
      {
        type: ReceiptProcessingStatusMap.PROCESSING,
        items: byStatus(ReceiptProcessingStatusMap.PROCESSING),
        onShow,
      },
      {
        type: ReceiptProcessingStatusMap.FAILED,
        items: byStatus(ReceiptProcessingStatusMap.FAILED),
        onEdit,
        onShow,
      },
    ];
  }, [items, onConfirm, onEdit, onShow]);

  return (
    <Tabs
      ariaLabel="Sections"
      defaultValue={defaultActiveTab}
      items={groups.map((group) => ({
        value: group.type,
        label: `receipt.${group.type.toLowerCase()}`,
        content: (
          <ReceiptList
            items={group.items}
            onEdit={group.onEdit}
            onShow={group.onShow}
            onConfirm={group.onConfirm}
            subcategories={subcategories}
          />
        ),
      }))}
    />
  );
}
