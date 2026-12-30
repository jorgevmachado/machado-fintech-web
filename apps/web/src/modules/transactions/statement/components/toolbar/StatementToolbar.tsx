'use client';

import { Button, Dropdown, IconSwitch, Input, Text, useTranslationResolver } from '@fintech/ui';

import { FilterPill } from '@/src/components';

import { PeriodSelector } from '../../../shared/period-selector';
import {
  STATEMENT_GROUPINGS,
  STATEMENT_GROUPING_LABELS,
} from '../../hooks/use-statement-preferences';

import type {
  StatementGrouping,
  StatementPeriod,
  StatementView,
} from '../../hooks/use-statement-preferences';

export type StatementToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  filtersOpen: boolean;
  filtersPanelId: string;
  /** Search, direction, situation, account and card — never the month. */
  activeFilterCount: number;
  onToggleFilters: () => void;
  grouping: StatementGrouping;
  onGroupingChange: (grouping: StatementGrouping) => void;
  view: StatementView;
  onViewChange: (view: StatementView) => void;
  /** Month total; `null` hides it while loading. */
  total: number | null;
  /** Mês selecionado, exibido nos seletores de mês e ano. */
  period: StatementPeriod | null;
  onPeriodChange: (period: StatementPeriod) => void;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onCreateSingle: () => void;
  onCreateSeries: () => void;
};

/**
 * Search, filters, grouping, view and the create action. Mobile puts the search
 * and the total on the first line and the controls on the second; desktop keeps
 * everything in one line.
 */
export default function StatementToolbar({
  search,
  onSearchChange,
  filtersOpen,
  filtersPanelId,
  activeFilterCount,
  onToggleFilters,
  grouping,
  onGroupingChange,
  view,
  onViewChange,
  total,
  period,
  onPeriodChange,
  onPreviousMonth,
  onNextMonth,
  onCreateSingle,
  onCreateSeries,
}: StatementToolbarProps) {
  const { resolve } = useTranslationResolver();

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="flex items-center gap-2">
        <PeriodSelector period={period} onChange={onPeriodChange} />
        <Button
          type="button"
          appearance="icon"
          iconLeft="chevron-left"
          aria-label={resolve('transactions.statement.toolbar.previous_month')}
          onClick={onPreviousMonth}
        />
        <Button
          type="button"
          appearance="icon"
          iconLeft="chevron-right"
          aria-label={resolve('transactions.statement.toolbar.next_month')}
          onClick={onNextMonth}
        />
      </div>

      <div className="order-1 min-w-0 flex-1 lg:max-w-xs">
        <Input
          type="search"
          name="search"
          value={search}
          leadingIcon="search"
          placeholder={resolve('transactions.statement.toolbar.search.placeholder')}
          aria-label={resolve('transactions.statement.toolbar.search.label')}
          onValueChange={onSearchChange}
        />
      </div>

      {total !== null ? (
        <Text
          as="span"
          tone="subtle"
          className="order-2 shrink-0 text-xs tabular-nums lg:order-3 lg:ml-auto"
        >
          {total}{' '}
          {resolve(
            total === 1
              ? 'transactions.statement.counter_one'
              : 'transactions.statement.counter_other',
          )}
        </Text>
      ) : null}

      <div className="order-3 flex w-full flex-wrap items-center gap-2 lg:order-4 lg:w-auto lg:justify-end">
        <Button
          type="button"
          appearance="outline"
          size="sm"
          iconLeft="filter"
          onClick={onToggleFilters}
          aria-expanded={filtersOpen}
          aria-controls={filtersOpen ? filtersPanelId : undefined}
        >
          {resolve('transactions.statement.toolbar.filters')}
          {activeFilterCount > 0 ? (
            <span className="min-w-5 rounded-full bg-[color:var(--app-accent-soft,#eff6ff)] px-1.5 text-center text-xs tabular-nums text-[color:var(--app-accent,#1d4ed8)]">
              {activeFilterCount}
              <span className="sr-only">
                {' '}
                {resolve(
                  activeFilterCount === 1
                    ? 'transactions.statement.toolbar.active_filter_one'
                    : 'transactions.statement.toolbar.active_filter_other',
                )}
              </span>
            </span>
          ) : null}
        </Button>

        <div
          role="group"
          aria-label={resolve('transactions.statement.toolbar.group_by_label')}
          className="hidden items-center gap-1 sm:flex"
        >
          <span className="px-1 text-xs text-[color:var(--app-text-muted,#64748b)]">
            {resolve('transactions.statement.toolbar.group_by')}
          </span>
          {STATEMENT_GROUPINGS.map((option) => {
            const active = grouping === option;
            return (
              <FilterPill
                key={option}
                active={active}
                onClick={() => onGroupingChange(option)}
                className="h-7 px-2.5 text-xs cursor-pointer"
              >
                {resolve(STATEMENT_GROUPING_LABELS[option])}
              </FilterPill>
            );
          })}
        </div>

        <div role="group" aria-label={resolve('transactions.statement.toolbar.view_label')} className="flex items-center">
          <IconSwitch
            offIcon="list"
            onIcon="table"
            offLabel={resolve('transactions.statement.toolbar.view_cards')}
            onLabel={resolve('transactions.statement.toolbar.view_table')}
            checked={view === 'table'}
            onCheckedChange={(checked) => onViewChange(checked ? 'table' : 'cards')}
          />
        </div>

        <Dropdown
          trigger={
            <Button type="button" size="sm" iconLeft="plus" className="ml-auto lg:ml-0">
              <span className="hidden sm:inline">
                {resolve('transactions.statement.toolbar.new_transaction')}
              </span>
            </Button>
          }
          items={[
            {
              key: 'single',
              label: resolve('transactions.statement.toolbar.create_single'),
              onClick: onCreateSingle,
            },
            {
              key: 'series',
              label: resolve('transactions.statement.toolbar.create_series'),
              onClick: onCreateSeries,
            },
          ]}
        />
      </div>
    </div>
  );
}