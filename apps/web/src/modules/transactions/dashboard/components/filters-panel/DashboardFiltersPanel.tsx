'use client';

import { Button, useTranslationResolver } from '@fintech/ui';

import { FilterPill } from '@/src/components';

import { TransactionDirectionLabels, TransactionDirectionList } from '../../../transaction/enum';

import type {
  DashboardFilterName,
  DashboardFilterOption,
  DashboardFilters,
} from '../../hooks/use-dashboard-filters';
import type { TransactionDirectionEnum } from '../../../transaction/enum';
import type { ReactNode } from 'react';

type DashboardFilterSetter = <TName extends DashboardFilterName>(
  name: TName,
  value: DashboardFilters[TName],
) => void;

export type DashboardFiltersPanelProps = {
  id?: string;
  filters: DashboardFilters;
  accounts: DashboardFilterOption[];
  categories: DashboardFilterOption[];
  hasActiveFilters: boolean;
  onFilterChange: DashboardFilterSetter;
  onClearFilters: () => void;
};

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-[color:var(--app-text-muted,#64748b)] sm:w-20 sm:pt-2">
        {label}
      </span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {children}
      </div>
    </div>
  );
}

/**
 * Grupos de escolha única: direção, conta e categoria. Cada grupo abre com um
 * pílula neutra, e clicar na pílula já ativa limpa o grupo.
 *
 * O filtro é aplicado em memória sobre as entradas do período, então a lista
 * não depende de requisição: as opções vêm do cadastro de contas e categorias.
 * Grupo sem opção não é renderizado.
 */
export default function DashboardFiltersPanel({
  id,
  filters,
  accounts,
  categories,
  hasActiveFilters,
  onFilterChange,
  onClearFilters,
}: DashboardFiltersPanelProps) {
  const { resolve } = useTranslationResolver();

  return (
    <section
      id={id}
      aria-label={resolve('transactions.dashboard.filters.title')}
      className="space-y-4 rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] p-4"
    >
      <FilterGroup label={resolve('transactions.dashboard.filters.direction')}>
        <FilterPill active={!filters.direction} onClick={() => onFilterChange('direction', undefined)}>
          {resolve('transactions.dashboard.filters.all')}
        </FilterPill>
        {TransactionDirectionList.map((direction: TransactionDirectionEnum) => {
          const active = filters.direction === direction;
          return (
            <FilterPill
              key={direction}
              active={active}
              onClick={() => onFilterChange('direction', active ? undefined : direction)}
            >
              {resolve(TransactionDirectionLabels[direction])}
            </FilterPill>
          );
        })}
      </FilterGroup>

      {accounts.length > 0 ? (
        <FilterGroup label={resolve('transactions.dashboard.filters.account')}>
          <FilterPill active={!filters.account_id} onClick={() => onFilterChange('account_id', undefined)}>
            {resolve('transactions.dashboard.filters.all_accounts')}
          </FilterPill>
          {accounts.map((account) => {
            const active = filters.account_id === account.value;
            return (
              <FilterPill
                key={account.value}
                active={active}
                onClick={() => onFilterChange('account_id', active ? undefined : account.value)}
              >
                {account.label}
              </FilterPill>
            );
          })}
        </FilterGroup>
      ) : null}

      {categories.length > 0 ? (
        <FilterGroup label={resolve('transactions.dashboard.filters.category')}>
          <FilterPill active={!filters.category_id} onClick={() => onFilterChange('category_id', undefined)}>
            {resolve('transactions.dashboard.filters.all_categories')}
          </FilterPill>
          {categories.map((category) => {
            const active = filters.category_id === category.value;
            return (
              <FilterPill
                key={category.value}
                active={active}
                onClick={() => onFilterChange('category_id', active ? undefined : category.value)}
              >
                {category.label}
              </FilterPill>
            );
          })}
        </FilterGroup>
      ) : null}

      {hasActiveFilters ? (
        <div className="flex justify-end">
          <Button type="button" appearance="outline" size="sm" iconLeft="close" onClick={onClearFilters}>
            {resolve('transactions.dashboard.filters.clear')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
