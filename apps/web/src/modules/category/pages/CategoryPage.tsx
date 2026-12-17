'use client';

import { useCallback ,useEffect } from 'react';

import { Button ,Pagination ,Text ,useModal } from '@fintech/ui';

import { Delete } from '@/src/components';

import { useCategories } from '../hooks';
import { Category } from '../schemas';
import { CategoryForm, CategoryList } from '../components';
import type { TCategoryPersist } from '../services/bff';

export default function CategoryPage() {
  const { modal, openModal, closeModal } = useModal();
  const { meta, isLoading, items, fetchList, persist, goToPage, remove } = useCategories();

  const handleDelete = useCallback(async (identifier: string) => {
    await remove(identifier);
    closeModal();
  }, [remove, closeModal]);

  const openModalDelete = (item: Category) => {
    openModal({
      title: `category.delete.confirm, {name: ${item.name}}`,
      children: <Delete identifier={item.id} onClose={closeModal} onSubmit={handleDelete} />,
    });
  }

  const handleSubmit = useCallback(async (item: TCategoryPersist) => {
    await persist(item);
    closeModal();
  }, [persist, closeModal]);

  const openModalForm = (item?: Category) => {
    openModal({
      title: item?.id ? `category.edit.title, {name: ${item.name}}` : 'category.create.title',
      children: <CategoryForm key={item?.id ?? 'new'} item={item} onSubmit={handleSubmit} onCancel={closeModal} />,
    });
  }

  useEffect(() => {
    void fetchList({ page: '1' });
  }, [fetchList]);

  return (
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between">
        <Text as="h1" color="text-[color:var(--app-text-strong,#020617)]" className="text-2xl font-bold">category.title</Text>
        <Button onClick={() => openModalForm()} iconLeft="plus">category.create.title</Button>
      </div>
      {isLoading ? (
        <Text className="text-[color:var(--app-text-muted,#64748b)]">category.list.loading</Text>
      ) : (
        <>
          <CategoryList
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