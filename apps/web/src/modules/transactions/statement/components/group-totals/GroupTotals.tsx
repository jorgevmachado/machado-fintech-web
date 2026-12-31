'use client';
import { useTranslationResolver, useUI } from '@fintech/ui';

import { cn } from '@/src/shared/temp-class-name';

import { formatCurrency } from '../transaction-amount/TransactionAmount';

import type { StatementGroupTotals } from '../../hooks/use-statement';

export type GroupTotalsProps = {
  totals: StatementGroupTotals;
  className?: string;
};

/**
 * Entradas e saídas do grupo no cabeçalho da lista. Um lado zerado não aparece:
 * com o filtro de direção ativo só um deles faz sentido. O sinal fica na cor e
 * no `+`/`-`, para a leitura não depender só da cor.
 *
 * Tom `-strong` e sem `opacity-80`: em 11px sobre `--app-surface-muted` o tom
 * normal com transparência cai para ~2.7:1, abaixo de AA. Os tokens estão em
 * `packages/theme/src/tokens.css`; o precedente do mesmo critério é
 * `packages/theme/src/alert/alert.ts`.
 *
 * O sinal é o hífen, igual ao `TransactionAmount`, para o cabeçalho e as linhas
 * alinharem em `tabular-nums`. O valor é formatado em módulo: `formatCurrency`
 * já emite o sinal do próprio número, e um total negativo (entrada negativa,
 * saída negativa) renderizaria `- -R$ 40,00`.
 *
 * Um total não finito é descartado em vez de virar `R$ NaN` na tela.
 */
export default function GroupTotals({ totals, className }: GroupTotalsProps) {
  const { resolve } = useTranslationResolver();
  const { locale } = useUI();

  const sides = [
    {
      key: 'inflow',
      value: totals.inflow,
      label: resolve('transactions.statement.totals.inflow'),
      sign: '+',
      className: 'text-[color:var(--app-positive-strong,#065f46)]',
    },
    {
      key: 'outflow',
      value: totals.outflow,
      label: resolve('transactions.statement.totals.outflow'),
      sign: '-',
      className: 'text-[color:var(--app-negative-strong,#991b1b)]',
    },
  ].filter((side) => Number.isFinite(side.value) && side.value !== 0);

  if (sides.length === 0) return null;

  return (
    <span
      className={cn([
        'inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums',
        className ?? '',
      ])}
    >
      {sides.map((side) => (
        <span key={side.key} className={cn(['whitespace-nowrap font-medium', side.className])}>
          <span className="font-normal">{side.label}</span> {side.sign}{' '}
          {formatCurrency(Math.abs(side.value), locale)}
        </span>
      ))}
    </span>
  );
}
