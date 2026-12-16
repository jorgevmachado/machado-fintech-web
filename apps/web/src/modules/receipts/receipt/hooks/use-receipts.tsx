'use client';

import { useCallback, useState } from 'react';

import type { TPaginatedMeta } from '@fintech/shared';
import { useAlert, useLoading, type TAlertActionOptions } from '@fintech/ui';

import { Receipt } from '../schemas';
import {
  backendErrorMessage,
  receiptBffService,
} from '../services/bff';

import type {
  TReceiptBatch,
  TReceiptBffFilter,
  TReceiptConfirmOutcome,
  TReceiptConfirmPayload,
  TReceiptPersist,
} from '../services/bff';

const messagePrefix = 'receipt';

type UseReceiptsResult = {
  meta: TPaginatedMeta | undefined;
  items: Array<Receipt>;
  receiptBatch: TReceiptBatch | undefined;
  fetchList: (
    params?: TReceiptBffFilter,
    options?: TAlertActionOptions,
  ) => Promise<void>;
  goToPage: (
    page: number,
    params?: TReceiptBffFilter,
    options?: TAlertActionOptions,
  ) => Promise<void>;
  refresh: () => Promise<void>;
  persist: (
    item: TReceiptPersist,
    options?: TAlertActionOptions,
  ) => Promise<Receipt | { message: string } | undefined>;
  confirm: (
    item: TReceiptConfirmPayload,
    options?: TAlertActionOptions,
  ) => Promise<TReceiptConfirmOutcome | undefined>;
  batchUpload: (
    files: Array<File>,
    options?: TAlertActionOptions,
  ) => Promise<TReceiptBatch | undefined>;
  isLoading: boolean;
};

export default function useReceipts(): UseReceiptsResult {
  const { execute, isLoading } = useLoading();
  const { executeServiceAlert } = useAlert();

  const [meta, setMeta] = useState<TPaginatedMeta | undefined>(undefined);
  const [items, setItems] = useState<Array<Receipt>>([]);
  const [receiptBatch, setReceiptBatch] = useState<TReceiptBatch | undefined>(undefined);

  const fetchList = useCallback(
    async (params?: TReceiptBffFilter, options?: TAlertActionOptions) => {
      await execute(async () => {
        const response = await receiptBffService.fetchList({
          ...params,
          ...(params?.page && !params?.limit ? { limit: '10' } : {}),
        });
        executeServiceAlert({
          isOk: response.isOk,
          type: 'list',
          alert: options?.alert,
          defaultAlert: 'error',
          errorMessage: options?.errorMessage,
          messagePrefix,
          successMessage: options?.successMessage,
        });

        const instance = response.instance;
        if (!instance) {
          return;
        }

        if (Array.isArray(instance)) {
          setItems(instance);
          return;
        }
        setMeta(instance.meta);
        setItems(instance.items);
      });
    },
    [execute, executeServiceAlert],
  );

  const clampPage = useCallback((page: number, totalPages: number) => {
    return Math.min(Math.max(page, 1), Math.max(totalPages, 1));
  }, []);

  const goToPage = useCallback(
    async (page: number, params?: TReceiptBffFilter, options?: TAlertActionOptions) => {
      const targetPage = clampPage(page, meta?.total_pages ?? 1);

      if (targetPage === meta?.current_page || isLoading) {
        return;
      }

      await fetchList({ ...params, page: targetPage.toString() }, options);
    },
    [clampPage, fetchList, isLoading, meta?.current_page, meta?.total_pages],
  );

  const refresh = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await fetchList();
  }, [fetchList, isLoading]);

  const persist = useCallback(
    async (item: TReceiptPersist, options?: TAlertActionOptions) => {
      return execute(async () => {
        // O recibo só é editado, e a rota recebe o `id` no body. Ela devolve
        // `{ message }`, não o recurso — por isso o tipo do retorno é a união.
        const response = await receiptBffService.persist({ ...item });
        executeServiceAlert({
          isOk: response.isOk,
          type: 'update',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
          message: response.isOk ? undefined : backendErrorMessage(response),
          messagePrefix,
          successMessage: options?.successMessage,
        });
        if (response.isOk) {
          await refresh();
        }
        return response.instance;
      });
    },
    [execute, executeServiceAlert, refresh],
  );

  const confirm = useCallback(
    async (item: TReceiptConfirmPayload, options?: TAlertActionOptions) => {
      return execute(async () => {
        const outcome = await receiptBffService.confirm(item);

        if (outcome.status === 'confirmed') {
          executeServiceAlert({
            isOk: true,
            type: 'confirm',
            alert: options?.alert,
            defaultAlert: 'both',
            messagePrefix,
            successMessage: options?.successMessage,
          });
          await refresh();
          return outcome;
        }

        // O 409 de ocorrência existente tem tratamento próprio: pedir consentimento
        // e reenviar. Alertar aqui trataria o conflito como falha e esconderia o
        // caminho de sobrescrita do usuário.
        if (outcome.status === 'conflict') {
          return outcome;
        }

        executeServiceAlert({
          isOk: false,
          type: 'confirm',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
          messagePrefix,
        });
        return outcome;
      });
    },
    [execute, executeServiceAlert, refresh],
  );

  const batchUpload = useCallback(
    async (files: Array<File>, options?: TAlertActionOptions) => {
      return execute(async () => {
        const response = await receiptBffService.batchUpload(files);
        executeServiceAlert({
          isOk: response.isOk,
          type: 'batch',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
          messagePrefix,
          successMessage: options?.successMessage,
        });
        setReceiptBatch(response.instance);
        if (response.isOk) {
          await refresh();
        }
        return response.instance;
      });
    },
    [execute, executeServiceAlert, refresh],
  );

  return {
    meta,
    items,
    receiptBatch,
    fetchList,
    goToPage,
    refresh,
    persist,
    confirm,
    batchUpload,
    isLoading,
  };
}
