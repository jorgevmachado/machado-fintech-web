'use client';
import { Badge, Text, useTranslationResolver, useUI } from '@fintech/ui';

import { FormSection } from '@/src/components';

import { TransactionKindLabels, TransactionKindMap } from '../../../transaction-series/enum';
import { formatDateOnly } from '../../hooks/use-statement';

import type { Statement } from '../../schemas';

type SeriesOriginSectionProps = {
  entry: Statement;
};

/**
 * Read-only block with the series an occurrence comes from. The occurrence index
 * is 1-based in the API, so it is shown as it arrives — the label says which
 * installment of the plan this is.
 */
export default function SeriesOriginSection({ entry }: SeriesOriginSectionProps) {
  const { resolve } = useTranslationResolver();
  const { locale } = useUI();
  const series = entry.transaction_serie;
  if (!series) return null;

  const isInstallmentPlan =
    series.kind === TransactionKindMap.CLOSED && series.installments !== undefined;
  const occurrenceOn = entry.occurrence_on ?? entry.expected_on;
  const wasMoved = entry.expected_on.getTime() !== occurrenceOn.getTime();

  return (
    <FormSection
      title={resolve('transactions.series.origin.title')}
      description={resolve('transactions.series.origin.description')}
    >
      <div className="space-y-1">
        <Text as="span" size="xs" tone="subtle" className="uppercase tracking-wide">
          {resolve('transactions.series.origin.name')}
        </Text>
        <p className="text-sm font-medium text-[color:var(--app-text,#0f172a)]">{series.name}</p>
      </div>

      <div className="space-y-1">
        <Text as="span" size="xs" tone="subtle" className="uppercase tracking-wide">
          {resolve('transactions.series.origin.kind')}
        </Text>
        <div>
          <Badge variant="outline">{TransactionKindLabels[series.kind]}</Badge>
        </div>
      </div>

      {isInstallmentPlan ? (
        <div className="space-y-1">
          <Text as="span" size="xs" tone="subtle" className="uppercase tracking-wide">
            {resolve('transactions.series.origin.occurrence')}
          </Text>
          <p className="text-sm text-[color:var(--app-text,#0f172a)] tabular-nums">
            {resolve('transactions.series.origin.installment', {
              index: entry.occurrence_index ?? 0,
              total: series.installments,
            })}
          </p>
        </div>
      ) : null}

      {wasMoved ? (
        <div className="space-y-1">
          <Text as="span" size="xs" tone="subtle" className="uppercase tracking-wide">
            {resolve('transactions.series.origin.original_date')}
          </Text>
          <p className="text-sm text-[color:var(--app-text,#0f172a)] tabular-nums">{formatDateOnly(occurrenceOn, locale)}</p>
        </div>
      ) : null}
    </FormSection>
  );
}