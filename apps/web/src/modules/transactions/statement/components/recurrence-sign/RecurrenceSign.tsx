'use client';
import { useTranslationResolver } from '@fintech/ui';

import { TransactionKindMap } from '../../../transaction-series/enum';
import { isSeriesOccurrence } from '../../schemas';

import type { Statement } from '../../schemas';

/**
 * Which installment of the plan the entry is. `occurrence_index` is 1-based in the
 * API, so it is shown as it arrives.
 */
export default function RecurrenceSign({ entry }: { entry: Statement }) {
  const { resolve } = useTranslationResolver();

  if (!isSeriesOccurrence(entry)) return null;

  const isInstallmentPlan =
    entry.transaction_serie?.kind === TransactionKindMap.CLOSED &&
    entry.installments !== undefined &&
    entry.occurrence_index !== undefined;

  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-[color:var(--app-text-muted,#64748b)]">
      <span className="sr-only">
        {resolve('transactions.statement.series_of', { name: entry.transaction_serie?.name ?? '' })}
      </span>
      {isInstallmentPlan ? (
        <span className="tabular-nums">{`${entry.occurrence_index}/${entry.installments}`}</span>
      ) : null}
    </span>
  );
}