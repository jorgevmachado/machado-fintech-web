'use client';
import { useCallback ,useState } from 'react';

import { TPaginatedMeta } from '@fintech/shared';
import { useLoading ,useAlert ,TAlertActionOptions } from '@fintech/ui';

import { Institution } from '../schemas';
import { TInstitutionFilter ,TInstitutionPersist, institutionBffService } from '../services/bff';

type UseInstitutionsResult = {
  meta: TPaginatedMeta | undefined;
  items: Array<Institution>;
  remove: (identifier: string, options?: TAlertActionOptions) => Promise<{ message: string } | undefined>;
  refresh: () => Promise<void>;
  persist: (item: TInstitutionPersist, options?: TAlertActionOptions) => Promise<Institution | { message: string } | undefined>;
  goToPage: (page: number, params?: TInstitutionFilter, options?: TAlertActionOptions) => Promise<void>;
  fetchList: (params?: TInstitutionFilter, options?: TAlertActionOptions) => Promise<{ items: Array<Institution>, meta: TPaginatedMeta | undefined }>;
  fetchItem: (identifier: string, options?: TAlertActionOptions) => Promise<Institution | undefined>;
  isLoading: boolean;
};

const messagePrefix = 'institution';

export default function useInstitutions(): UseInstitutionsResult {
  const { execute, isLoading } = useLoading();
  const { executeServiceAlert } = useAlert();

  const [meta, setMeta] = useState<TPaginatedMeta | undefined>(undefined);
  const [items, setItems] = useState<Array<Institution>>([]);

  const fetchList = useCallback(async (params?: TInstitutionFilter, options?: TAlertActionOptions): Promise<{ items: Array<Institution>, meta: TPaginatedMeta | undefined }> => {
    return await execute(async () => {
      const response = await institutionBffService.fetchList({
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
        return {
          items: [],
          meta: undefined,
        };
      }

      if (Array.isArray(instance)) {
        setItems(instance);
        return {
          items: instance,
          meta: undefined,
        };
      }
      setMeta(instance.meta);
      setItems(instance.items);
      return {
        items: instance.items,
        meta: instance.meta,
      };
    })
  }, [execute, executeServiceAlert]);

  const clampPage = useCallback((page: number, totalPages: number) => {
    return Math.min(Math.max(page, 1), Math.max(totalPages, 1));
  }, []);

  const goToPage = useCallback(async (
    page: number,
    params?: TInstitutionFilter,
    options?: TAlertActionOptions,
  ) => {
    const targetPage = clampPage(page, meta?.total_pages ?? 1);

    if (targetPage === meta?.current_page || isLoading) {
      return;
    }

    await fetchList({ ...params, page: page.toString() }, options);
  }, [clampPage, fetchList, isLoading, meta?.current_page, meta?.total_pages]);

  const refresh = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await fetchList();
  }, [fetchList, isLoading]);


  const create = useCallback(async (item: TInstitutionPersist, options?: TAlertActionOptions): Promise<Institution | undefined> => {
    return execute(async () => {
      const response = await institutionBffService.create(item);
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
  }, [execute, executeServiceAlert, refresh]);

  const update = useCallback(async (item: TInstitutionPersist, options?: TAlertActionOptions): Promise<{message: string} | undefined> => {
    const identifier = item.id;
    // Inalcançável pela API pública: `persist` só chama `update` quando `item.id`
    // é truthy. Mantido como guarda para chamadas diretas futuras.
    /* istanbul ignore next */
    if (!identifier) {
      executeServiceAlert({
        isOk: false,
        type: 'update',
        alert: options?.alert,
        defaultAlert: 'error',
        errorMessage: options?.errorMessage ?? 'institution.errors.no_id',
        messagePrefix,
        successMessage: options?.successMessage,
      });
      return;
    }

    return execute(async () => {
      const response = await institutionBffService.update(identifier, item);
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
  }, [execute, executeServiceAlert, refresh]);

  const persist = useCallback(async (item: TInstitutionPersist, options?: TAlertActionOptions) => {
    return item.id ? update(item, options) : create(item, options);
  }, [create, update]);

  const remove = useCallback(async (identifier: string, options?: TAlertActionOptions): Promise<{message: string} | undefined> => {
    return execute(async () => {
      const response = await institutionBffService.delete(identifier);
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
  }, [execute, executeServiceAlert, refresh]);

  const fetchItem = useCallback(async (identifier: string, options?: TAlertActionOptions): Promise<Institution | undefined> => {
    return await execute(async () => {
      const response = await institutionBffService.fetchItem(identifier);
      executeServiceAlert({
        isOk: response.isOk,
        type: 'item',
        alert: options?.alert,
        defaultAlert: 'error',
        errorMessage: options?.errorMessage,
        messagePrefix,
        successMessage: options?.successMessage,
      });
      return response.instance;
    });
  }, [execute, executeServiceAlert]);

  return {
    meta,
    items,
    remove,
    refresh,
    persist,
    goToPage,
    fetchList,
    fetchItem,
    isLoading,
  }
}