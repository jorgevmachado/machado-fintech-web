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