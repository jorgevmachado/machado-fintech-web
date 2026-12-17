'use client';

import { useCallback, useState } from 'react';

import { useLoading } from '@fintech/ui';

import { paymentBffService } from '../services/bff';

import type { TPaymentDashboard, TPaymentDashboardParams } from '../schemas';

export type PaymentDashboardStatus = 'loading' | 'error' | 'empty' | 'success';

type UsePaymentDashboardResult = {
  dashboard: TPaymentDashboard | undefined;
  status: PaymentDashboardStatus;
  isLoading: boolean;
  fetchDashboard: (params: TPaymentDashboardParams) => Promise<void>;
  retry: () => Promise<void>;
  lastParams: TPaymentDashboardParams | undefined;
};

/**
 * O dashboard renderiza os próprios estados de erro/vazio inline, então a falha
 * fica no `status` em vez de virar toast — alertar aqui duplicaria a mensagem.
 */
export default function usePaymentDashboard(): UsePaymentDashboardResult {
  const { execute, isLoading } = useLoading();
  const [dashboard, setDashboard] = useState<TPaymentDashboard | undefined>(undefined);
  const [status, setStatus] = useState<PaymentDashboardStatus>('loading');
  const [lastParams, setLastParams] = useState<TPaymentDashboardParams | undefined>(undefined);

  const fetchDashboard = useCallback(
    async (params: TPaymentDashboardParams) => {
      setLastParams(params);
      setStatus('loading');

      await execute(async () => {
        const response = await paymentBffService.fetchDashboard(params);

        if (response.isFailure) {
          setDashboard(undefined);
          setStatus('error');
          return;
        }

        setDashboard(response.instance);
        setStatus(response.instance.summary.count === 0 ? 'empty' : 'success');
      });
    },
    [execute],
  );

  /** Repete a última requisição — é a ação de retry do estado de erro. */
  const retry = useCallback(async () => {
    if (lastParams) {
      await fetchDashboard(lastParams);
    }
  }, [fetchDashboard, lastParams]);

  return { dashboard, status, isLoading, fetchDashboard, retry, lastParams };
}
