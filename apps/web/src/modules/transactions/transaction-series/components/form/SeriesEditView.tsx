'use client';
import { useEffect, useState } from 'react';

import { Button, useModal, useTranslationResolver } from '@fintech/ui';

import { Delete, PageSectionHeader } from '@/src/components';

import { TransactionKindLabels } from '../../enum';
import useTransactionSeries from '../../hooks/use-transaction-series';
import TransactionSeriesForm from './TransactionSeriesForm';

import type { TransactionOptionsResult } from '../../../transaction/hooks/use-transaction-options';
import type { TTransactionSeriesPersist } from '../../services/bff';

type SeriesEditViewProps = {
  seriesId: string;
  options: TransactionOptionsResult;
  onNotFound: (message: string) => void;
  onCancel: () => void;
  onDone: () => void;
};

/**
 * The same form of the creation, filled with the stored series. Its only entry
 * point is an occurrence, so the way back returns to that occurrence.
 */
export default function SeriesEditView({
  seriesId,
  options,
  onNotFound,
  onCancel,
  onDone,
}: SeriesEditViewProps) {
  const { resolve } = useTranslationResolver();
  const { modal, openModal, closeModal } = useModal();
  const { series, isLoading, error, fetchById, persist, remove } = useTransactionSeries(seriesId);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    void fetchById(seriesId).then((loaded) => {
      if (!loaded) onNotFound(resolve('transactions.series.not_found'));
    });
  }, [fetchById, onNotFound, resolve, seriesId]);

  async function handleSubmit(input: TTransactionSeriesPersist) {
    setIsSubmitting(true);
    try {
      const response = await persist({ ...input, id: seriesId });
      if (response) onDone();
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Só é chamado com a série carregada: o botão nem aparece antes disso. */
  function openDeleteDialog(current: NonNullable<ReturnType<typeof useTransactionSeries>['series']>) {
    openModal({
      title: resolve('transactions.series.delete.title'),
      children: (
        <Delete
          identifier={current.id}
          title={resolve('transactions.series.delete.title')}
          description={resolve('transactions.series.delete.description')}
          itemLabel={resolve('transactions.series.delete.item_label')}
          itemValue={current.name}
          onClose={closeModal}
          onSubmit={async (identifier) => {
            const wasRemoved = await remove(identifier);
            closeModal();
            if (wasRemoved) onDone();
          }}
        />
      ),
    });
  }

  function renderBody() {
    if (isLoading) {
      return (
        <p className="text-sm text-[color:var(--app-text-muted,#64748b)]">
          {resolve('transactions.series.loading')}
        </p>
      );
    }
    if (!series) {
      return error ? <p className="text-sm text-[color:var(--app-negative-strong,#991b1b)]">{error}</p> : null;
    }

    return (
      // Remounted per series: the stored values apply on mount, never through an effect reset.
      <TransactionSeriesForm
        key={series.id}
        item={series}
        options={options}
        isLoadingOptions={options.isLoading}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={onCancel}
      />
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageSectionHeader
        badge={resolve('transactions.statement.title')}
        title={resolve('transactions.series.edit_title')}
        subtitle={series ? resolve(TransactionKindLabels[series.kind]) : undefined}
        aside={
          series ? (
            <Button
              type="button"
              appearance="outline"
              size="sm"
              iconLeft="trash"
              tone="danger"
              onClick={() => openDeleteDialog(series)}
            >
              {resolve('transactions.series.delete.title')}
            </Button>
          ) : undefined
        }
      />

      {options.error ? (
        <p className="text-sm text-[color:var(--app-negative-strong,#991b1b)]">{resolve(options.error)}</p>
      ) : null}
      {renderBody()}
      {modal}
    </div>
  );
}