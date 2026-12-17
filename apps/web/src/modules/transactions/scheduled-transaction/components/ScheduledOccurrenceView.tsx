'use client';
import { useState } from 'react';

import { Button, useAlert, useModal, useTranslationResolver } from '@fintech/ui';

import { Delete, PageSectionHeader } from '@/src/components';

import SeriesOriginSection from '../../statement/components/series-origin-section/SeriesOriginSection';
import { resolveScheduledStoredId } from '../../statement/hooks/use-toggle-statement-entry-settled';
import TransactionForm from '../../transaction/components/form/TransactionForm';
import { scheduledTransactionBffService } from '../services/bff';

import type { Statement } from '../../statement/schemas';
import type { TransactionOptionsResult } from '../../transaction/hooks/use-transaction-options';
import type { TTransactionPersist } from '../../transaction/services/bff';

type ScheduledOccurrenceViewProps = {
  /** The statement entry of the occurrence: it already carries the series and the index. */
  entry: Statement;
  options: TransactionOptionsResult;
  onCancel: () => void;
  onDone: () => void;
  onEditSeries: () => void;
};

/**
 * One occurrence of a series, always as an edit form.
 *
 * The statement already answers both the stored occurrence and the one the
 * series generates, so the form is filled from the entry itself: no second
 * request, and a projected occurrence can be edited before it is ever stored.
 */
export default function ScheduledOccurrenceView({
  entry,
  options,
  onCancel,
  onDone,
  onEditSeries,
}: ScheduledOccurrenceViewProps) {
  const { showAlert } = useAlert();
  const { resolve } = useTranslationResolver();
  const { modal, openModal, closeModal } = useModal();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const seriesId = entry.transaction_serie?.id;
  const storedId = resolveScheduledStoredId(entry);

  async function handleSubmit(input: TTransactionPersist) {
    if (!seriesId || entry.occurrence_index === undefined) {
      showAlert({ variant: 'error', message: 'transactions.scheduled.errors.missing_series' });
      return;
    }

    // The payload is built field by field: `input.id` is the list key, which for a
    // projected occurrence is synthetic and means nothing to the backend.
    const payload = {
      name: input.name,
      note: input.note,
      value: input.value,
      direction: input.direction,
      account: input.account,
      credit_card: input.credit_card,
      subcategory: input.subcategory,
      status: input.status,
      expected_on: input.expected_on,
      settled_on: input.settled_on,
      occurrence_on: entry.occurrence_on ?? entry.expected_on,
      occurrence_index: entry.occurrence_index,
    };

    setIsSubmitting(true);
    try {
      const response = storedId
        ? await scheduledTransactionBffService.updateOccurrence(seriesId, storedId, payload)
        : await scheduledTransactionBffService.createOccurrence(seriesId, payload);

      if (response.isFailure) {
        showAlert({ variant: 'error', message: response.errors.join(' ') });
        return;
      }

      showAlert({ variant: 'success', message: 'transactions.scheduled.save_success' });
      onDone();
    } finally {
      setIsSubmitting(false);
    }
  }

  function openResetDialog(series: string, identifier: string) {
    openModal({
      title: resolve('transactions.scheduled.revert.title'),
      children: (
        <Delete
          identifier={identifier}
          confirmLabel={resolve('transactions.scheduled.revert.confirm')}
          title={resolve('transactions.scheduled.revert.title')}
          description={resolve('transactions.scheduled.revert.description')}
          itemLabel={resolve('transactions.scheduled.revert.item_label')}
          itemValue={entry.name}
          onClose={closeModal}
          onSubmit={async (target) => {
            const response = await scheduledTransactionBffService.deleteOccurrence(series, target);
            closeModal();

            if (response.isFailure) {
              showAlert({ variant: 'error', message: response.errors.join(' ') });
              return;
            }

            showAlert({ variant: 'success', message: 'transactions.scheduled.revert.success' });
            onDone();
          }}
        />
      ),
    });
  }

  return (
    <div className="w-full space-y-6">
      <PageSectionHeader
        badge={resolve('transactions.statement.title')}
        title={resolve('transactions.scheduled.title')}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" appearance="outline" size="sm" iconLeft="reply-all" onClick={onEditSeries}>
              {resolve('transactions.scheduled.edit_series')}
            </Button>
            {storedId && seriesId ? (
              <Button
                type="button"
                appearance="outline"
                size="sm"
                iconLeft="reply"
                tone="danger"
                onClick={() => openResetDialog(seriesId, storedId)}
              >
                {resolve('transactions.scheduled.revert.action')}
              </Button>
            ) : null}
          </div>
        }
      />

      {options.error ? (
        <p className="text-sm text-[color:var(--app-negative-strong,#991b1b)]">{resolve(options.error)}</p>
      ) : null}

      <TransactionForm
        item={entry}
        options={options}
        isLoadingOptions={options.isLoading}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={onCancel}
        leadingSection={<SeriesOriginSection entry={entry} />}
      />
      {modal}
    </div>
  );
}