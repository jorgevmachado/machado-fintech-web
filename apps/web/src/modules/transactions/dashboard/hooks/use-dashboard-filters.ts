'use client';
import { useCallback, useEffect, useState } from 'react';

import { accountBffService } from '@/src/modules/account/services/bff';
import { categoryBffService } from '@/src/modules/category/services/bff';

import type { TransactionDirectionEnum } from '../../transaction/enum';
import type { Statement } from '../../statement/schemas';
import type { TCrudList } from '@fintech/shared';

/**
 * Filtros do dashboard. Diferente do extrato, aqui tudo é aplicado **em
 * memória**: a página já carrega o período inteiro para calcular os totais, e
 * filtrar sobre esse array é instantâneo, sem requisição nova.
 *
 * Por isso a categoria é filtrável de verdade — a API só aceita
 * `subcategory_id`, mas as entradas trazem `category_id`.
 */
export type DashboardFilters = {
  direction?: TransactionDirectionEnum;
  account_id?: string;
  category_id?: string;
};

export type DashboardFilterOption = {
  label: string;
  value: string;
};

/** Nome de cada filtro, para o setter genérico e para a contagem de ativos. */
export type DashboardFilterName = keyof DashboardFilters;

export type DashboardFiltersResult = {
  filters: DashboardFilters;
  setFilter: <TName extends DashboardFilterName>(
    name: TName,
    value: DashboardFilters[TName],
  ) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
  /** Contas ativas, para o grupo de conta. */
  accounts: DashboardFilterOption[];
  /** Categorias ativas, para o grupo de categoria. */
  categories: DashboardFilterOption[];
};

const EMPTY_FILTERS: DashboardFilters = {};

/** Mesmo teto do onboarding: o endpoint não filtra por `is_active`. */
const OPTIONS_PAGE_SIZE = '50';

/** A lista pode vir paginada ou como array cru, dependendo do endpoint. */
function toItems<T>(list: TCrudList<T>): Array<T> {
  return Array.isArray(list) ? list : list.items;
}

/**
 * Uma entrada passa quando casa **todos** os filtros escolhidos. Um filtro
 * ausente não restringe nada.
 *
 * Entrada sem categoria só aparece quando nenhuma categoria está escolhida:
 * filtrar por uma categoria e ainda ver os lançamentos sem classificação faria
 * o gráfico contradizer o próprio filtro.
 */
export function matchesDashboardFilters(
  entry: Statement,
  filters: DashboardFilters,
): boolean {
  if (filters.direction && entry.direction !== filters.direction) return false;
  if (filters.account_id && entry.account.id !== filters.account_id) return false;
  if (filters.category_id && entry.category_id !== filters.category_id) return false;

  return true;
}

/** Entradas que passam nos filtros; sem filtro nenhum devolve o mesmo array. */
export function filterDashboardEntries(
  entries: Statement[],
  filters: DashboardFilters,
): Statement[] {
  if (Object.keys(filters).length === 0) return entries;

  return entries.filter((entry) => matchesDashboardFilters(entry, filters));
}

/**
 * Filtros do dashboard e as opções que os alimentam.
 *
 * Chama os `bffService` direto, como o onboarding: uma falha ao carregar as
 * opções **não** vira alerta — o grupo correspondente simplesmente não aparece,
 * e o dashboard continua utilizável.
 */
export default function useDashboardFilters(): DashboardFiltersResult {
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
  const [accounts, setAccounts] = useState<DashboardFilterOption[]>([]);
  const [categories, setCategories] = useState<DashboardFilterOption[]>([]);

  useEffect(() => {
    let isCurrent = true;

    async function load(): Promise<void> {
      const [accountsResponse, categoriesResponse] = await Promise.all([
        accountBffService.fetchList({ limit: OPTIONS_PAGE_SIZE }),
        categoryBffService.fetchList({ limit: OPTIONS_PAGE_SIZE }),
      ]);

      if (!isCurrent) return;

      if (accountsResponse.isOk && accountsResponse.instance) {
        setAccounts(
          toItems(accountsResponse.instance)
            .filter((account) => account.isActive)
            .map((account) => ({ label: account.name, value: account.id })),
        );
      }

      if (categoriesResponse.isOk && categoriesResponse.instance) {
        setCategories(
          toItems(categoriesResponse.instance)
            .filter((category) => category.is_active)
            .map((category) => ({ label: category.name, value: category.id })),
        );
      }
    }

    load().catch(() => {
      // Sem as opções o filtro não é oferecido; o dashboard segue inteiro.
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  const setFilter = useCallback(
    <TName extends DashboardFilterName>(name: TName, value: DashboardFilters[TName]) => {
      setFilters((current) => {
        const next: DashboardFilters = { ...current };
        delete next[name];

        // `''` e `undefined` limpam o filtro em vez de criar um grupo vazio.
        if (value !== undefined && value !== '') {
          next[name] = value;
        }

        return next;
      });
    },
    [],
  );

  const clearFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  const hasActiveFilters = Object.keys(filters).length > 0;

  return {
    filters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    accounts,
    categories,
  };
}
