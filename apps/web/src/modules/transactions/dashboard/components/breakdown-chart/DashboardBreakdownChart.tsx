'use client';
import { DonutChart, Icon } from '@fintech/ui';

import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/card';

import { formatCurrency } from '../../../statement/components/transaction-amount/TransactionAmount';

import type { OutflowSlice } from '../../hooks/use-dashboard-summary';

export type DashboardBreakdownChartProps = {
  title: string;
  description: string;
  slices: OutflowSlice[];
  totalOutflow: number;
  emptyText: string;
  centerLabel: string;
  icon: string;
  locale: 'en-US' | 'pt-BR' | 'es-UE';
};

/**
 * Painel de um gráfico de saídas: só o `Card` e o cabeçalho. Toda a interação
 * (hover, foco, legenda, centro) vive no `DonutChart` de `@fintech/ui`, para o
 * mesmo gráfico servir a qualquer tela.
 */
export default function DashboardBreakdownChart({
  title,
  description,
  slices,
  totalOutflow,
  emptyText,
  centerLabel,
  icon,
  locale,
}: DashboardBreakdownChartProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
          <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">{description}</p>
        </div>
        <span
          className="rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] p-2.5 text-[color:var(--app-text-muted,#64748b)] [&_svg]:size-5"
          aria-hidden="true"
        >
          <Icon icon={icon} />
        </span>
      </CardHeader>

      <CardContent className="@container flex flex-1 flex-col">
        <DonutChart
          data={slices}
          ariaLabel={title}
          centerLabel={centerLabel}
          emptyText={emptyText}
          valueFormatter={(value) => formatCurrency(value, locale)}
          totalLabel={formatCurrency(totalOutflow, locale)}
        />
      </CardContent>
    </Card>
  );
}
