'use client';
import { useMemo, useState } from 'react';

import { Button, useTranslationResolver, useUI } from '@fintech/ui';

import { FilterPill, PageSectionHeader } from '@/src/components';
import { Card } from '@/src/components/card';
import { cn } from '@/src/shared/temp-class-name';

import { PeriodSelector } from '../../shared/period-selector';
import useStatement from '../../statement/hooks/use-statement';
import DashboardBreakdownChart from '../components/breakdown-chart/DashboardBreakdownChart';
import DashboardFiltersPanel from '../components/filters-panel/DashboardFiltersPanel';
import DashboardOnboarding from '../components/onboarding/DashboardOnboarding';
import DashboardPending from '../components/pending/DashboardPending';
import DashboardShortcuts from '../components/shortcuts/DashboardShortcuts';
import DashboardSummary from '../components/summary/DashboardSummary';
import useDashboardFilters, { filterDashboardEntries } from '../hooks/use-dashboard-filters';
import useDashboardOnboarding from '../hooks/use-dashboard-onboarding';
import useDashboardPeriod from '../hooks/use-dashboard-period';
import { useDashboardSummary } from '../hooks/use-dashboard-summary';

import type { DashboardMode } from '../hooks/use-dashboard-period';

/** Altura mínima compartilhada pelos cards de gráfico/lista e seus skeletons, para trocar de mês não "pular". */
const PANEL_MIN_HEIGHT = 'min-h-96';

/**
 * Grade de largura total dos painéis do mês. Em `xl` fica 2x2 (dois gráficos por
 * linha); em `2xl` os três donuts cabem numa linha e as pendências ocupam a de
 * baixo. Os donuts não vão a quatro colunas iguais porque, a 25% de largura, o
 * `@container` do painel cai abaixo de `@md` e o anel empilha sobre a legenda.
 */
const PANELS_GRID = 'grid gap-6 xl:grid-cols-12';
const DONUT_PANEL = 'xl:col-span-6 2xl:col-span-4';
const PENDING_PANEL = 'xl:col-span-6 2xl:col-span-12';

/** Os modos na ordem em que aparecem; `year` primeiro porque é o padrão. */
const DASHBOARD_MODES: DashboardMode[] = ['year', 'month'];

const DASHBOARD_MODE_LABELS: Record<DashboardMode, string> = {
  year: 'transactions.dashboard.mode.year',
  month: 'transactions.dashboard.mode.month',
};

/** Id do painel de filtros, ligado ao botão que o abre por `aria-controls`. */
const FILTERS_PANEL_ID = 'dashboard-filters-panel';

function SkeletonBlock({ className }: { className: string }) {
  return (
    <div
      className={cn([
        'animate-pulse rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)]',
        className,
      ])}
    />
  );
}

/** Placeholders com as grades e alturas aproximadas dos blocos finais. */
function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <SkeletonBlock key={index} className="h-44" />
        ))}
      </div>
      <div className={PANELS_GRID}>
        <SkeletonBlock className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])} />
        <SkeletonBlock className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])} />
        <SkeletonBlock className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])} />
        <SkeletonBlock className={cn([PANEL_MIN_HEIGHT, PENDING_PANEL])} />
      </div>
    </div>
  );
}

/**
 * Home da área privada: visão somente leitura do período selecionado no
 * cabeçalho, um ano inteiro ou um mês dele. Todo número vem do extrato daquele
 * período, numa única requisição.
 */
export default function MonthDashboardPage() {
  const { resolve } = useTranslationResolver();
  const { locale } = useUI();
  const {
    mode,
    setMode,
    periodLabel,
    period,
    filters,
    previousPeriod,
    nextPeriod,
    setPeriod,
  } = useDashboardPeriod();
  const { entries, isLoading, error, refresh } = useStatement(filters);
  const onboarding = useDashboardOnboarding();
  const {
    filters: dashboardFilters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    accounts,
    categories,
  } = useDashboardFilters();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Os filtros são aplicados em memória: a página já carrega o período inteiro
  // para os totais, então trocar de filtro não dispara requisição nova.
  const filteredEntries = useMemo(
    () => filterDashboardEntries(entries, dashboardFilters),
    [entries, dashboardFilters],
  );

  const { summary, pending, outflowByCategory, outflowByAccount, inflowByAccount } = useDashboardSummary(filteredEntries, {
    unclassified: resolve('transactions.dashboard.chart.unclassified'),
    others: resolve('transactions.dashboard.chart.others'),
  });

  const activeFilterCount = Object.keys(dashboardFilters).length;

  const isStatementReady = !isLoading && !error;
  const showOnboarding = onboarding.status === 'ready' && isStatementReady;

  function renderMonthBlocks() {
    if (isLoading) return <DashboardSkeleton label={resolve('transactions.dashboard.loading')} />;

    if (error) {
      return (
        <Card role="alert" className="flex flex-col items-start gap-4 p-6">
          <div className="space-y-1">
            <p className="font-medium text-[color:var(--app-text-strong,#020617)]">
              {resolve('transactions.dashboard.error.title')}
            </p>
            <p className="text-sm text-[color:var(--app-negative-strong,#991b1b)]">{resolve(error)}</p>
          </div>
          <Button type="button" appearance="outline" onClick={refresh}>
            {resolve('transactions.dashboard.error.retry')}
          </Button>
        </Card>
      );
    }

    return (
      <div className="space-y-6">
        <DashboardSummary summary={summary} locale={locale} />
        <div className={PANELS_GRID}>
          <div className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])}>
            <DashboardBreakdownChart
              title={resolve('transactions.dashboard.category_chart.title')}
              description={resolve('transactions.dashboard.category_chart.description')}
              slices={outflowByCategory.slices}
              total={outflowByCategory.total}
              emptyText={resolve('transactions.dashboard.category_chart.empty')}
              centerLabel={resolve('transactions.dashboard.chart.total')}
              icon="chart-line"
              locale={locale}
            />
          </div>
          <div className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])}>
            <DashboardBreakdownChart
              title={resolve('transactions.dashboard.account_chart.title')}
              description={resolve('transactions.dashboard.account_chart.description')}
              slices={outflowByAccount.slices}
              total={outflowByAccount.total}
              emptyText={resolve('transactions.dashboard.account_chart.empty')}
              centerLabel={resolve('transactions.dashboard.chart.total')}
              icon="landmark"
              locale={locale}
            />
          </div>
          <div className={cn([PANEL_MIN_HEIGHT, DONUT_PANEL])}>
            <DashboardBreakdownChart
              title={resolve('transactions.dashboard.inflow_account_chart.title')}
              description={resolve('transactions.dashboard.inflow_account_chart.description')}
              slices={inflowByAccount.slices}
              total={inflowByAccount.total}
              emptyText={resolve('transactions.dashboard.inflow_account_chart.empty')}
              centerLabel={resolve('transactions.dashboard.chart.total')}
              icon="hand-holding"
              locale={locale}
            />
          </div>
          <div className={cn([PANEL_MIN_HEIGHT, PENDING_PANEL])}>
            <DashboardPending overdue={pending.overdue} upcoming={pending.upcoming} locale={locale} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageSectionHeader
        badge={resolve('transactions.dashboard.badge')}
        title={periodLabel}
        subtitle={resolve('transactions.dashboard.subtitle')}
        aside={
          <div className="flex flex-wrap items-end gap-2">
            <div
              role="group"
              aria-label={resolve('transactions.dashboard.mode.label')}
              className="flex items-center gap-1"
            >
              {DASHBOARD_MODES.map((option) => (
                <FilterPill
                  key={option}
                  active={mode === option}
                  onClick={() => setMode(option)}
                  className="h-9 px-3 text-sm cursor-pointer"
                >
                  {resolve(DASHBOARD_MODE_LABELS[option])}
                </FilterPill>
              ))}
            </div>
            <PeriodSelector period={period} mode={mode} onChange={setPeriod} />
            <div className="flex items-center gap-2">
              <Button
                type="button"
                appearance="icon"
                iconLeft="chevron-left"
                aria-label={resolve('transactions.dashboard.previous_month')}
                onClick={previousPeriod}
              />
              <Button
                type="button"
                appearance="icon"
                iconLeft="chevron-right"
                aria-label={resolve('transactions.dashboard.next_month')}
                onClick={nextPeriod}
              />
            </div>
            <Button
              type="button"
              appearance="outline"
              size="sm"
              iconLeft="filter"
              aria-expanded={filtersOpen}
              aria-controls={filtersOpen ? FILTERS_PANEL_ID : undefined}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {resolve('transactions.dashboard.filters.button')}
              {hasActiveFilters ? (
                <span className="min-w-5 rounded-full bg-[color:var(--app-accent-soft,#eff6ff)] px-1.5 text-center text-xs tabular-nums text-[color:var(--app-accent,#1d4ed8)]">
                  {activeFilterCount}
                </span>
              ) : null}
            </Button>
          </div>
        }
      />

      {filtersOpen ? (
        <DashboardFiltersPanel
          id={FILTERS_PANEL_ID}
          filters={dashboardFilters}
          accounts={accounts}
          categories={categories}
          hasActiveFilters={hasActiveFilters}
          onFilterChange={setFilter}
          onClearFilters={clearFilters}
        />
      ) : null}

      {showOnboarding ? (
        <DashboardOnboarding
          hasAccounts={onboarding.hasAccounts}
          hasActiveCategories={onboarding.hasActiveCategories}
          hasTransactions={summary.activeCount > 0}
        />
      ) : null}

      {renderMonthBlocks()}

      <DashboardShortcuts />

    </div>
  );
}
