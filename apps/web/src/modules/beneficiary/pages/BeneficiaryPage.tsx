'use client';
import { useCallback ,useEffect } from 'react';
import { Button ,Pagination ,useModal, Text } from '@fintech/ui';

import { Delete } from '@/src/components';

import { useBeneficiaries } from '../hooks';
import { Beneficiary } from '../schemas';
import { BeneficiaryForm ,BeneficiaryList } from '../components';

import type { TBeneficiaryPersist } from '../services/bff';

export default function BeneficiaryPage() {
  const { modal, openModal, closeModal } = useModal();
  const { meta, isLoading, items, fetchList, persist, goToPage, remove } = useBeneficiaries();

  const handleDelete = useCallback(async (identifier: string) => {
    await remove(identifier);
    closeModal();
  }, [remove, closeModal]);

  const openModalDelete = (item: Beneficiary) => {
    openModal({
      title: `beneficiary.delete.confirm, {name: ${item.name}}`,
      children: <Delete identifier={item.id} onClose={closeModal} onSubmit={handleDelete} />,
    });
  }

  const handleSubmit = useCallback(async (item: TBeneficiaryPersist) => {
    await persist(item);
    closeModal()
  }, [persist, closeModal]);

  const openModalForm = (item?: Beneficiary) => {
    openModal({
      title: item?.id ? `beneficiary.edit.title, {name: ${item.name}}` : 'beneficiary.create.title',
      children: <BeneficiaryForm key={item?.id ?? 'new'} item={item} onSubmit={handleSubmit} onCancel={closeModal} />,
    });
  }

  useEffect(() => {
    void fetchList({ page: '1' });
  }, [fetchList]);

  return (
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between">
        <Text as="h1" color="text-[color:var(--app-text-strong,#020617)]" className="text-2xl font-bold">beneficiary.title</Text>
        <Button onClick={() => openModalForm()}>beneficiary.create.title</Button>
      </div>
      {isLoading ? (
        <Text className="text-[color:var(--app-text-muted,#64748b)]">beneficiary.list.loading</Text>
      ) : (
        <>
          <BeneficiaryList
            items={items}
            onEdit={openModalForm}
            onDelete={openModalDelete}
          />
          {meta && items.length > 0 && (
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