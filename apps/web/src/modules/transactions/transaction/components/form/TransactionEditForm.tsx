'use client';
import { useState } from 'react';

import { useAlert } from '@fintech/ui';

import { transactionBffService } from '../../services/bff';
import TransactionForm from './TransactionForm';

import type { TransactionFormRecord } from './TransactionForm';
import type { TransactionOptionsResult } from '../../hooks/use-transaction-options';
import type { TTransactionPersist } from '../../services/bff';

type TransactionEditFormProps = {
  /** The statement entry being edited; without it the form creates a new transaction. */
  transaction?: TransactionFormRecord;
  options: TransactionOptionsResult;
  onCancel: () => void;
  onDone: () => void;
};

/** Standalone transaction form: `POST` to create, `PUT` to replace the whole transaction. */
export default function TransactionEditForm({
  transaction,
  options,
  onCancel,
  onDone,
}: TransactionEditFormProps) {
  const { showAlert } = useAlert();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(input: TTransactionPersist) {
    setIsSubmitting(true);

    try {
      const response = transaction?.id
        ? await transactionBffService.update(transaction.id, input)
        : await transactionBffService.create(input);

      if (response.isFailure) {
        showAlert({ variant: 'error', message: response.errors.join(' ') });
        return;
      }

      showAlert({
        variant: 'success',
        message: transaction
          ? 'transactions.form.success.update'
          : 'transactions.form.success.create',
      });
      onDone();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <TransactionForm
      item={transaction}
      options={options}
      isLoadingOptions={options.isLoading}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    />
  );
}