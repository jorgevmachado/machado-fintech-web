'use client';
import { useCallback, useState } from 'react';

import { useAlert } from '@fintech/ui';

import { TransactionSeries } from '../schemas';
import { transactionSeriesBffService } from '../services/bff';

import type { TTransactionSeriesPersist } from '../services/bff';

/** Resposta da requisição identificada por `key`; o loading deriva da chave atual. */
type SeriesRequestState = {
  key: string;
  data: TransactionSeries | null;
  error: string | null;
};

const INITIAL_STATE: SeriesRequestState = { key: '', data: null, error: null };

/**
 * Uma série por vez, sempre pelo identificador: o único ponto de entrada é uma
 * ocorrência do extrato, que já carrega a série a que pertence.
 */
export default function useTransactionSeries(identifier?: string) {
  const { showAlert } = useAlert();
  const [state, setState] = useState<SeriesRequestState>(INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(false);

  const fetchById = useCallback(async (target: string) => {
    setIsLoading(true);
    try {
      const response = await transactionSeriesBffService.fetchItem(target);

      if (response.isFailure) {
        const message = response.errors.join(' ');
        setState({ key: target, data: null, error: message });
        showAlert({ variant: 'error', message });
        return undefined;
      }

      setState({ key: target, data: response.instance, error: null });
      return response.instance;
    } finally {
      setIsLoading(false);
    }
  }, [showAlert]);

  const persist = useCallback(async (item: TTransactionSeriesPersist) => {
    const response = item.id
      ? await transactionSeriesBffService.update(item.id, item)
      : await transactionSeriesBffService.create(item);

    if (response.isFailure) {
      showAlert({ variant: 'error', message: response.errors.join(' ') });
      return undefined;
    }

    showAlert({
      variant: 'success',
      message: item.id ? 'transactions.series.success.update' : 'transactions.series.success.create',
    });

    return response.instance;
  }, [showAlert]);

  const remove = useCallback(async (target: string) => {
    const response = await transactionSeriesBffService.delete(target);

    if (response.isFailure) {
      showAlert({ variant: 'error', message: response.errors.join(' ') });
      return false;
    }

    showAlert({ variant: 'success', message: 'transactions.series.success.delete' });
    return true;
  }, [showAlert]);

  const isCurrent = state.key === identifier;

  return {
    series: isCurrent ? state.data : null,
    error: isCurrent ? state.error : null,
    isLoading,
    fetchById,
    persist,
    remove,
  };
}