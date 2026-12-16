'use client';

import { useCallback, useState } from 'react';

import type { TPaginatedMeta } from '@fintech/shared';
import { useAlert, useLoading, type TAlertActionOptions } from '@fintech/ui';

import { ReceiptRules } from '../schemas';
import { receiptRulesBffService } from '../services/bff';

import type {
  TReceiptRulesBffFilter,
  TReceiptRulesBffPersist,
} from '../services/bff';
import type { TReceiptFieldRule, TReceiptRulesSeedResult } from '../schemas';

const messagePrefix = 'receipt.rules';

type UseReceiptRulesResult = {
  meta: TPaginatedMeta | undefined;
  items: Array<ReceiptRules>;
  fetchList: (
    params?: TReceiptRulesBffFilter,
    options?: TAlertActionOptions,
  ) => Promise<void>;
  goToPage: (
    page: number,
    params?: TReceiptRulesBffFilter,
    options?: TAlertActionOptions,
  ) => Promise<void>;
  refresh: () => Promise<void>;
  persist: (
    item: TReceiptRulesBffPersist,
    options?: TAlertActionOptions,
  ) => Promise<ReceiptRules | { message: string } | undefined>;
  remove: (
    identifier: string,
    options?: TAlertActionOptions,
  ) => Promise<{ message: string } | undefined>;
  persistFieldRules: (
    profile: ReceiptRules,
    fieldRules: TReceiptFieldRule[],
    options?: TAlertActionOptions,
  ) => Promise<{ message: string } | undefined>;
  seed: (options?: TAlertActionOptions) => Promise<TReceiptRulesSeedResult | undefined>;
  isLoading: boolean;
};

export default function useReceiptRules(): UseReceiptRulesResult {
  const { execute, isLoading } = useLoading();
  const { executeServiceAlert } = useAlert();

  const [meta, setMeta] = useState<TPaginatedMeta | undefined>(undefined);
  const [items, setItems] = useState<Array<ReceiptRules>>([]);

  const fetchList = useCallback(
    async (params?: TReceiptRulesBffFilter, options?: TAlertActionOptions) => {
      await execute(async () => {
        const response = await receiptRulesBffService.fetchList({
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
    async (page: number, params?: TReceiptRulesBffFilter, options?: TAlertActionOptions) => {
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

  const create = useCallback(
    async (item: TReceiptRulesBffPersist, options?: TAlertActionOptions) => {
      return execute(async () => {
        const response = await receiptRulesBffService.create(item);
        executeServiceAlert({
          isOk: response.isOk,
          type: 'create',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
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

  const update = useCallback(
    async (item: TReceiptRulesBffPersist, options?: TAlertActionOptions) => {
      const identifier = item.id;
      // Inalcançável pela API pública: `persist` só chama `update` com id truthy.
      /* istanbul ignore next */
      if (!identifier) {
        executeServiceAlert({
          isOk: false,
          type: 'update',
          alert: options?.alert,
          defaultAlert: 'error',
          errorMessage: options?.errorMessage,
          messagePrefix,
          successMessage: options?.successMessage,
        });
        return;
      }

      return execute(async () => {
        const response = await receiptRulesBffService.update(identifier, item);
        executeServiceAlert({
          isOk: response.isOk,
          type: 'update',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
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

  const persist = useCallback(
    async (item: TReceiptRulesBffPersist, options?: TAlertActionOptions) => {
      return item.id ? update(item, options) : create(item, options);
    },
    [create, update],
  );

  const remove = useCallback(
    async (identifier: string, options?: TAlertActionOptions) => {
      return execute(async () => {
        const response = await receiptRulesBffService.delete(identifier);
        executeServiceAlert({
          isOk: response.isOk,
          type: 'delete',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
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

  /**
   * Persiste a coleção inteira de `field_rules` do perfil. É reconciliação: o
   * array enviado vira o conjunto vivo, então quem chama manda todas as regras
   * que devem sobreviver.
   */
  const persistFieldRules = useCallback(
    async (
      profile: ReceiptRules,
      fieldRules: TReceiptFieldRule[],
      options?: TAlertActionOptions,
    ) => {
      return execute(async () => {
        const response = await receiptRulesBffService.persistFieldRules(profile, fieldRules);
        executeServiceAlert({
          isOk: response.isOk,
          type: 'update',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage,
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

  const seed = useCallback(
    async (options?: TAlertActionOptions) => {
      return execute(async () => {
        const response = await receiptRulesBffService.seed();
        // `seed` não é create/update/delete: usa mensagens próprias em vez do prefixo.
        executeServiceAlert({
          isOk: response.isOk,
          type: 'seed',
          alert: options?.alert,
          defaultAlert: 'both',
          errorMessage: options?.errorMessage ?? 'receipt.rules.seed.error',
          successMessage: options?.successMessage ?? 'receipt.rules.seed.success',
        });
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
    fetchList,
    goToPage,
    refresh,
    persist,
    remove,
    persistFieldRules,
    seed,
    isLoading,
  };
}
