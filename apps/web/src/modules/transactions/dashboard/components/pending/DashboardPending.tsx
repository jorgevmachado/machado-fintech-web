'use client';
import Link from 'next/link';

import { Icon, useTranslationResolver } from '@fintech/ui';

import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/card';
import { cn } from '@/src/shared/temp-class-name';

import { formatCurrency } from '../../../statement/components/transaction-amount/TransactionAmount';
import { TransactionDirectionMap } from '../../../transaction/enum';
import { toDateOnly } from '../../hooks/use-dashboard-summary';

import type { PendingGroup } from '../../hooks/use-dashboard-summary';
import type { Statement } from '../../../statement/schemas';

const STATEMENT_HREF = '/transaction';

export type DashboardPendingProps = {
  overdue: PendingGroup;
  upcoming: PendingGroup;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
};

type GroupTone = 'overdue' | 'upcoming';

const GROUP_TONE_CLASSES: Record<GroupTone, { badge: string; chip: string; icon: string }> = {
  overdue: {
    badge: 'border-[color:var(--app-negative,#dc2626)] text-[color:var(--app-negative-strong,#991b1b)]',
    chip: 'border-[color:var(--app-negative,#dc2626)] text-[color:var(--app-negative-strong,#991b1b)]',
    icon: 'text-[color:var(--app-negative,#dc2626)]',
  },
  upcoming: {
    badge: 'border-[color:var(--app-border,#e2e8f0)] text-[color:var(--app-text-subtle,#475569)]',
    chip: 'border-[color:var(--app-border,#e2e8f0)] text-[color:var(--app-text,#0f172a)]',
    icon: 'text-[color:var(--app-accent,#1d4ed8)]',
  },
};

/**
 * Dia e mês curto lidos direto do `YYYY-MM-DD`, nunca de um `Date` que o fuso
 * poderia mover. O mês abreviado sai do `Intl` com `timeZone: 'UTC'`, porque o
 * `Date` de meia-noite UTC vira o mês anterior em fuso negativo.
 */
function DateChip({ value, tone, locale }: { value: string; tone: GroupTone; locale: string }) {
  const [year, month, day] = value.split('-');
  const monthShort = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
    .replace('.', '');

  return (
    <span
      className={cn([
        'flex size-11 shrink-0 flex-col items-center justify-center rounded-lg border leading-none',
        GROUP_TONE_CLASSES[tone].chip,
      ])}
    >
      <span className="text-base font-bold tabular-nums">{day}</span>
      <span className="mt-0.5 text-[10px] uppercase tracking-wide opacity-70">{monthShort}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

function PendingRow({
  entry,
  tone,
  locale,
}: {
  entry: Statement;
  tone: GroupTone;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
}) {
  const isInflow = entry.direction === TransactionDirectionMap.IN;

  return (
    <li>
      <Link
        href={STATEMENT_HREF}
        className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[color:var(--app-surface-hover,rgba(241,245,249,0.7))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent-border,#3b82f6)]"
      >
        <DateChip value={toDateOnly(entry.expected_on)} tone={tone} locale={locale} />
        <span className="min-w-0 flex-1 truncate text-sm text-[color:var(--app-text,#0f172a)]">
          {entry.name}
        </span>
        <span
          className={cn([
            'shrink-0 whitespace-nowrap text-sm font-medium tabular-nums',
            isInflow
              ? 'text-[color:var(--app-positive,#059669)]'
              : 'text-[color:var(--app-negative,#dc2626)]',
          ])}
        >
          {isInflow ? '+' : '-'} {formatCurrency(entry.value, locale)}
        </span>
      </Link>
    </li>
  );
}

function PendingGroupSection({
  title,
  group,
  emptyText,
  tone,
  locale,
}: {
  title: string;
  group: PendingGroup;
  emptyText: string;
  tone: GroupTone;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
}) {
  const { resolve } = useTranslationResolver();
  const count = group.items.length + group.remaining;
  const icon = tone === 'overdue' ? 'warning' : 'calendar';

  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h4 className="flex items-center gap-2 px-2 text-sm font-medium text-[color:var(--app-text-subtle,#475569)]">
        <span className={cn(['inline-flex', GROUP_TONE_CLASSES[tone].icon])} aria-hidden="true">
          <Icon icon={icon} className="size-4" />
        </span>
        {title}
        <span
          className={cn([
            'rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums',
            tone === 'overdue' && count === 0
              ? GROUP_TONE_CLASSES.upcoming.badge
              : GROUP_TONE_CLASSES[tone].badge,
          ])}
        >
          {count}
        </span>
      </h4>

      {group.items.length === 0 ? (
        <p className="flex flex-1 items-center gap-2 rounded-xl border border-dashed border-[color:var(--app-border,#e2e8f0)] px-3 py-6 text-sm text-[color:var(--app-text-muted,#64748b)]">
          <Icon icon="list" aria-hidden="true" className="size-4 shrink-0" />
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-0.5">
          {group.items.map((entry) => (
            <PendingRow key={entry.id} entry={entry} tone={tone} locale={locale} />
          ))}
        </ul>
      )}

      {group.remaining > 0 ? (
        <p className="px-2 text-xs text-[color:var(--app-text-muted,#64748b)]">
          {resolve('transactions.dashboard.pending.more', { remaining: group.remaining })}
        </p>
      ) : null}
    </section>
  );
}

/** Pendências atrasadas e próximas do mês; toda linha leva ao extrato. */
export default function DashboardPending({ overdue, upcoming, locale }: DashboardPendingProps) {
  const { resolve } = useTranslationResolver();

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-1">
        <CardTitle className="text-base font-semibold">
          {resolve('transactions.dashboard.pending.title')}
        </CardTitle>
        <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
          {resolve('transactions.dashboard.pending.description')}
        </p>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-5">
        <PendingGroupSection
          title={resolve('transactions.dashboard.pending.overdue')}
          group={overdue}
          emptyText={resolve('transactions.dashboard.pending.empty_overdue')}
          tone="overdue"
          locale={locale}
        />
        <PendingGroupSection
          title={resolve('transactions.dashboard.pending.upcoming')}
          group={upcoming}
          emptyText={resolve('transactions.dashboard.pending.empty_upcoming')}
          tone="upcoming"
          locale={locale}
        />
      </CardContent>
    </Card>
  );
}
