'use client';
import type { ReactNode } from 'react';

import { Icon, useTranslationResolver } from '@fintech/ui';

import { Card } from '@/src/components/card';
import { cn } from '@/src/shared/temp-class-name';

import { formatCurrency } from '../../../statement/components/transaction-amount/TransactionAmount';
import { shareOf } from '../../hooks/use-dashboard-summary';

import type { MonthSummary } from '../../hooks/use-dashboard-summary';

export type DashboardSummaryProps = {
  summary: MonthSummary;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
};

type Tone = 'inflow' | 'outflow' | 'neutral';

const TONE_CLASSES: Record<Tone, { icon: string; meter: string }> = {
  inflow: {
    icon: 'border-[color:var(--app-positive,#059669)] text-[color:var(--app-positive,#059669)]',
    meter: 'bg-[color:var(--app-positive,#059669)]',
  },
  outflow: {
    icon: 'border-[color:var(--app-negative,#dc2626)] text-[color:var(--app-negative,#dc2626)]',
    meter: 'bg-[color:var(--app-negative,#dc2626)]',
  },
  neutral: {
    icon: 'border-[color:var(--app-accent-border,#3b82f6)] text-[color:var(--app-accent,#1d4ed8)]',
    meter: 'bg-[color:var(--app-accent,#1d4ed8)]',
  },
};

/** O sinal do resultado é mostrado só pela cor. */
function resultClassName(value: number): string {
  return value >= 0
    ? 'text-[color:var(--app-positive,#059669)]'
    : 'text-[color:var(--app-negative,#dc2626)]';
}

function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function IndicatorCard({
  title,
  tone,
  icon,
  children,
}: {
  title: string;
  tone: Tone;
  icon: string;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[color:var(--app-text-subtle,#475569)]">{title}</p>
        <span
          className={cn(['rounded-xl border p-2 [&_svg]:size-4', TONE_CLASSES[tone].icon])}
          aria-hidden="true"
        >
          <Icon icon={icon} />
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-3">{children}</div>
    </Card>
  );
}

/** Valor previsto e quanto dele já foi efetivado, como um medidor fino na mesma cor. */
function FlowIndicator({
  title,
  tone,
  icon,
  expected,
  settled,
  locale,
}: {
  title: string;
  tone: Exclude<Tone, 'neutral'>;
  icon: string;
  expected: number;
  settled: number;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
}) {
  const { resolve } = useTranslationResolver();
  const settledShare = shareOf(settled, expected);

  return (
    <IndicatorCard title={title} tone={tone} icon={icon}>
      <div>
        <p className="text-2xl font-bold tracking-tight text-[color:var(--app-text-strong,#020617)] md:text-3xl">
          {formatCurrency(expected, locale)}
        </p>
        <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
          {resolve('transactions.dashboard.summary.expected_in_month')}
        </p>
      </div>
      <div className="space-y-1.5">
        <div
          role="meter"
          aria-label={resolve('transactions.dashboard.summary.settled_meter', { title })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(settledShare * 100)}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--app-surface-muted,#f1f5f9)]"
        >
          <div
            className={cn(['h-full rounded-full transition-[width] duration-500', TONE_CLASSES[tone].meter])}
            style={{ width: `${settledShare * 100}%` }}
          />
        </div>
        <p className="flex justify-between gap-2 text-xs text-[color:var(--app-text-muted,#64748b)]">
          <span>
            {resolve('transactions.dashboard.summary.settled')}{' '}
            <span className="font-medium text-[color:var(--app-text,#0f172a)]">
              {formatCurrency(settled, locale)}
            </span>
          </span>
          <span className="tabular-nums">{formatPercent(settledShare)}</span>
        </p>
      </div>
    </IndicatorCard>
  );
}

const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Progresso de efetivação como um anel de valor único (um medidor, não uma pizza de duas fatias). */
function SettlementRing({ settledCount, activeCount }: { settledCount: number; activeCount: number }) {
  const { resolve } = useTranslationResolver();
  const share = shareOf(settledCount, activeCount);

  return (
    <div
      role="progressbar"
      aria-label={resolve('transactions.dashboard.summary.settlement_progress')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className="relative size-24 shrink-0"
    >
      <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          className="stroke-[color:var(--app-surface-muted,#f1f5f9)]"
        />
        <circle
          cx="40"
          cy="40"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - share)}
          className={cn([
            'stroke-[color:var(--app-accent,#1d4ed8)] transition-[stroke-dashoffset] duration-500',
            share === 0 ? 'opacity-0' : '',
          ])}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-bold tabular-nums text-[color:var(--app-text-strong,#020617)]">
        {formatPercent(share)}
      </span>
    </div>
  );
}

/** Indicadores do mês (previsto × efetivado) e o progresso de efetivação. Só renderiza o resumo dado. */
export default function DashboardSummary({ summary, locale }: DashboardSummaryProps) {
  const { resolve } = useTranslationResolver();

  return (
    <section
      aria-label={resolve('transactions.dashboard.summary.section_label')}
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <IndicatorCard
        title={resolve('transactions.dashboard.summary.expected_result')}
        tone="neutral"
        icon="percent"
      >
        <div>
          <p className={cn(['text-2xl font-bold tracking-tight md:text-3xl', resultClassName(summary.expectedResult)])}>
            {formatCurrency(summary.expectedResult, locale)}
          </p>
          <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
            {resolve('transactions.dashboard.summary.expected_result_hint')}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] px-3 py-2 text-xs">
          <span className="text-[color:var(--app-text-muted,#64748b)]">
            {resolve('transactions.dashboard.summary.settled_result')}
          </span>
          <span className={cn(['font-semibold tabular-nums', resultClassName(summary.settledResult)])}>
            {formatCurrency(summary.settledResult, locale)}
          </span>
        </div>
      </IndicatorCard>

      <FlowIndicator
        title={resolve('transactions.dashboard.summary.inflow')}
        tone="inflow"
        icon="arrow-up"
        expected={summary.inflow}
        settled={summary.settledInflow}
        locale={locale}
      />

      <FlowIndicator
        title={resolve('transactions.dashboard.summary.outflow')}
        tone="outflow"
        icon="arrow-down"
        expected={summary.outflow}
        settled={summary.settledOutflow}
        locale={locale}
      />

      <IndicatorCard
        title={resolve('transactions.dashboard.summary.settlement')}
        tone="neutral"
        icon="check"
      >
        <div className="flex items-center gap-4">
          <SettlementRing settledCount={summary.settledCount} activeCount={summary.activeCount} />
          <div className="space-y-1">
            <p className="text-sm text-[color:var(--app-text-subtle,#475569)]">
              <span className="text-xl font-bold tabular-nums text-[color:var(--app-text-strong,#020617)]">
                {summary.settledCount}
              </span>{' '}
              {resolve('transactions.dashboard.summary.of')}{' '}
              <span className="font-semibold tabular-nums text-[color:var(--app-text,#0f172a)]">
                {summary.activeCount}
              </span>
            </p>
            <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
              {resolve('transactions.dashboard.summary.settled_count_hint')}
            </p>
          </div>
        </div>
      </IndicatorCard>
    </section>
  );
}
