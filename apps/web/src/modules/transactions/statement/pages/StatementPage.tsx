'use client';

import { useId, useMemo, useState } from 'react';

import { Button, useAlert, useModal, useTranslationResolver } from '@fintech/ui';

import { Delete, EmptyList, PageSectionHeader } from '@/src/components';

import { ScheduledOccurrenceView } from '../../scheduled-transaction/components';
import { transactionBffService } from '../../transaction/services/bff';
import TransactionEditForm from '../../transaction/components/form/TransactionEditForm';
import useTransactionOptions from '../../transaction/hooks/use-transaction-options';
import SeriesCreateForm from '../../transaction-series/components/form/SeriesCreateForm';
import SeriesEditView from '../../transaction-series/components/form/SeriesEditView';
import StatementCards from '../components/card/StatementCard';
import StatementFiltersPanel from '../components/filters-panel/StatementFiltersPanel';
import StatementTable from '../components/table/StatementTable';
import StatementToolbar from '../components/toolbar/StatementToolbar';
import useStatement, { groupStatementEntries } from '../hooks/use-statement';
import useStatementPreferences from '../hooks/use-statement-preferences';
import useToggleStatementEntrySettled from '../hooks/use-toggle-statement-entry-settled';
import { isSeriesOccurrence } from '../schemas';

import type { Statement } from '../schemas';

type ViewMode =
  | { kind: 'list' }
  | { kind: 'form'; transaction?: Statement }
  | { kind: 'scheduled-form'; entry: Statement; seriesId: string }
  /** The only way into the series edit is an occurrence, so the way back is always known. */
  | { kind: 'series-edit'; seriesId: string; returnTo: Statement }
  | { kind: 'series-form' };

type SettledOverlay = { source: Array<Statement> | null; items: Record<string, Statement> };

const EMPTY_OVERLAY: SettledOverlay = { source: null, items: {} };

const LIST_MODE: ViewMode = { kind: 'list' };

export default function StatementPage() {
  const { showAlert } = useAlert();
  const { resolve } = useTranslationResolver();
  const { modal, openModal, closeModal } = useModal();
  const {
    preferences,
    monthLabel,
    period,
    setView,
    setGrouping,
    toggleFilters,
    setFilter,
    shiftPeriod,
    setPeriod,
    clearFilters,
  } = useStatementPreferences();
  const statementFilters = preferences.filters;
  const [search, setSearch] = useState('');
  const filtersPanelId = useId();

  const trimmedSearch = search.trim();
  const hasCardFilter = Boolean(statementFilters.credit_card_id) || statementFilters.only_credit_card === true;
  const activeFilterCount = [
    trimmedSearch,
    statementFilters.direction,
    statementFilters.status,
    statementFilters.account_id,
    hasCardFilter,
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  const requestFilters = useMemo(
    () => ({ ...statementFilters, search: trimmedSearch || undefined }),
    [statementFilters, trimmedSearch],
  );

  const { entries, total, isLoading, error, refresh } = useStatement(requestFilters);
  const options = useTransactionOptions();
  const { toggleSettled, togglingId } = useToggleStatementEntrySettled();
  const [mode, setMode] = useState<ViewMode>(LIST_MODE);
  const [settledOverlay, setSettledOverlay] = useState<SettledOverlay>(EMPTY_OVERLAY);

  const visibleEntries = useMemo(
    () =>
      settledOverlay.source === entries
        ? entries.map((entry) => settledOverlay.items[entry.id] ?? entry)
        : entries,
    [settledOverlay, entries],
  );

  const groups = useMemo(
    () => groupStatementEntries(visibleEntries, preferences.grouping),
    [visibleEntries, preferences.grouping],
  );

  function handleClearFilters() {
    clearFilters();
    setSearch('');
  }

  function handleNewTransaction() {
    setMode({ kind: 'form' });
  }

  function handleNewSeries() {
    setMode({ kind: 'series-form' });
  }

  function handleOpen(entry: Statement) {
    const seriesId = entry.transaction_serie?.id;

    if (isSeriesOccurrence(entry) && seriesId !== undefined && entry.occurrence_index !== undefined) {
      setMode({ kind: 'scheduled-form', entry, seriesId });
      return;
    }

    setMode({ kind: 'form', transaction: entry });
  }

  function backToList() {
    setMode(LIST_MODE);
  }

  /** Something on the month may have changed: back to the list and ask the statement again. */
  function backToReloadedList() {
    refresh();
    backToList();
  }

  function showNotFound(message: string) {
    showAlert({ variant: 'error', message });
    backToList();
  }

  async function handleToggleSettled(entry: Statement) {
    // Tie the result to the response on screen when the click happened.
    const source = entries;
    const shouldReload = Boolean(statementFilters.status);

    const updated = await toggleSettled(entry);
    if (!updated) return;

    if (shouldReload) {
      // The entry may no longer match the situation filter and has to leave the list.
      refresh();
      return;
    }

    setSettledOverlay((current) => ({
      source,
      items: { ...(current.source === source ? current.items : {}), [updated.id]: updated },
    }));
  }

  function openDeleteDialog(identifier: string, onConfirm: (identifier: string) => Promise<void>) {
    openModal({
      title: resolve('transactions.delete.title'),
      children: (
        <Delete
          identifier={identifier}
          title={resolve('transactions.delete.title')}
          onClose={closeModal}
          onSubmit={async (target) => {
            await onConfirm(target);
            closeModal();
          }}
        />
      ),
    });
  }

  if (mode.kind === 'scheduled-form') {
    const { entry, seriesId } = mode;

    return (
      <ScheduledOccurrenceView
        key={entry.id}
        entry={entry}
        options={options}
        onCancel={backToList}
        onDone={backToReloadedList}
        onEditSeries={() => setMode({ kind: 'series-edit', seriesId, returnTo: entry })}
      />
    );
  }

  if (mode.kind === 'series-edit') {
    const { seriesId, returnTo } = mode;

    return (
      <SeriesEditView
        seriesId={seriesId}
        options={options}
        onNotFound={showNotFound}
        onCancel={() => setMode({ kind: 'scheduled-form', entry: returnTo, seriesId })}
        onDone={backToReloadedList}
      />
    );
  }

  if (mode.kind === 'series-form') {
    return (
      <div className="w-full space-y-6">
        <PageSectionHeader
          badge={resolve('transactions.statement.title')}
          title={resolve('transactions.series.new_title')}
        />
        <SeriesCreateForm
          options={options}
          onCancel={backToList}
          onDone={backToReloadedList}
        />
      </div>
    );
  }

  if (mode.kind === 'form') {
    const editingTransaction = mode.transaction;

    return (
      <div className="w-full space-y-6">
        <PageSectionHeader
          badge={resolve('transactions.statement.title')}
          title={resolve(editingTransaction ? 'transactions.form.edit_title' : 'transactions.statement.new_transaction')}
          aside={
            editingTransaction ? (
              <Button
                type="button"
                appearance="outline"
                size="sm"
                iconLeft="trash"
                tone="danger"
                onClick={() =>
                  openDeleteDialog(editingTransaction.id, async (identifier) => {
                    const response = await transactionBffService.delete(identifier);
                    if (response.isFailure) {
                      showAlert({ variant: 'error', message: response.errors.join(' ') });
                      return;
                    }
                    showAlert({ variant: 'success', message: 'transactions.delete.success' });
                    backToReloadedList();
                  })
                }
              >
                {resolve('form.action.delete')}
              </Button>
            ) : undefined
          }
        />

        <TransactionEditForm
          transaction={editingTransaction}
          options={options}
          onCancel={backToList}
          onDone={backToReloadedList}
        />
        {modal}
      </div>
    );
  }

  const monthInSentence = monthLabel;

  function renderContent() {
    if (isLoading) {
      return (
        <p className="text-sm text-[color:var(--app-text-muted,#64748b)]">
          {resolve('transactions.statement.loading')}
        </p>
      );
    }
    if (error) {
      return <p className="text-sm text-[color:var(--app-negative-strong,#991b1b)]">{resolve(error)}</p>;
    }
    if (groups.length === 0) {
      return (
        <div className="flex flex-col items-center gap-4">
          <EmptyList
            title={resolve('transactions.statement.empty.title', { month: monthInSentence })}
            subtitle={
              hasFilters
                ? resolve('transactions.statement.empty.filters')
                : resolve('transactions.statement.empty.first', { month: monthInSentence })
            }
          />
          {hasFilters ? (
            <Button type="button" appearance="outline" onClick={handleClearFilters}>
              {resolve('transactions.statement.clear_filters')}
            </Button>
          ) : (
            <Button type="button" iconLeft="plus" onClick={handleNewTransaction}>
              {resolve('transactions.statement.new_transaction')}
            </Button>
          )}
        </div>
      );
    }
    if (preferences.view === 'table') {
      return (
        <StatementTable
          groups={groups}
          grouping={preferences.grouping}
          togglingId={togglingId}
          onToggleSettled={handleToggleSettled}
          onOpen={handleOpen}
        />
      );
    }
    return (
      <StatementCards
        groups={groups}
        togglingId={togglingId}
        onToggleSettled={handleToggleSettled}
        onOpen={handleOpen}
      />
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageSectionHeader badge={resolve('transactions.statement.title')} title={monthLabel} />

      <StatementToolbar
        search={search}
        onSearchChange={setSearch}
        filtersOpen={preferences.filtersOpen}
        filtersPanelId={filtersPanelId}
        activeFilterCount={activeFilterCount}
        onToggleFilters={toggleFilters}
        grouping={preferences.grouping}
        onGroupingChange={setGrouping}
        view={preferences.view}
        onViewChange={setView}
        total={isLoading || error ? null : total}
        period={period}
        onPeriodChange={setPeriod}
        onPreviousMonth={() => shiftPeriod(-1)}
        onNextMonth={() => shiftPeriod(1)}
        onCreateSingle={handleNewTransaction}
        onCreateSeries={handleNewSeries}
      />

      {preferences.filtersOpen ? (
        <StatementFiltersPanel
          id={filtersPanelId}
          filters={statementFilters}
          accounts={options.accounts}
          creditCards={options.creditCards}
          hasActiveFilters={hasFilters}
          onFilterChange={setFilter}
          onClearFilters={handleClearFilters}
        />
      ) : null}

      {renderContent()}
      {modal}
    </div>
  );
}