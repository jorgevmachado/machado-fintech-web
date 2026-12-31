'use client';
import { useMemo } from 'react';

import {
  TransactionDirectionMap,
  TransactionStatusMap,
  type TransactionDirectionEnum,
} from '@/src/modules/transactions/transaction/enum';

import type { Statement } from '../../statement/schemas';
import type { DonutChartDatum } from '@fintech/ui';

/** Máximo de pendências listadas em cada grupo (`Atrasadas`/`Próximas`); o resto vira `e mais N`. */
export const DASHBOARD_PENDING_LIMIT = 5;

/** Fatias nomeadas de um gráfico de saídas; o resto dobra em `Outras`. */
export const DASHBOARD_BREAKDOWN_LIMIT = 5;

/**
 * Totais de um mês, sempre sem entradas `CANCELED`. Os previstos somam
 * `PENDING` + `SETTLED`; os efetivados somam apenas `SETTLED`.
 */
export type MonthSummary = {
  inflow: number;
  outflow: number;
  expectedResult: number;
  settledInflow: number;
  settledOutflow: number;
  settledResult: number;
  /** Entradas com status `SETTLED`. */
  settledCount: number;
  /** Toda entrada que não é `CANCELED`. */
  activeCount: number;
};

/** Primeiras pendências de um grupo, já ordenadas e cortadas, mais quantas ficaram de fora. */
export type PendingGroup = {
  items: Statement[];
  remaining: number;
};

/** Dimensão pela qual um gráfico de fluxo agrupa. */
export type BreakdownDimension = 'category' | 'account';

/**
 * Fatias de um gráfico de fluxo, mais o total da direção agrupada.
 *
 * Não há percentual em cada fatia: o `DonutChart` deriva a fração do próprio
 * total, então um `share` aqui seria um campo que ninguém lê e que poderia
 * divergir do desenhado.
 */
export type FlowBreakdown = {
  slices: DonutChartDatum[];
  /** Total da direção do gráfico (entradas ou saídas, sem canceladas); vai no centro do donut. */
  total: number;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * `YYYY-MM-DD` de um `Date`, lido em **UTC**.
 *
 * `reviveDateOnly` do extrato cria a data à meia-noite UTC; ler com
 * `getFullYear`/`getMonth`/`getDate` em um fuso negativo devolveria o dia
 * anterior. Mesmo cuidado que `formatDateOnly` de `use-statement` toma ao
 * formatar.
 */
export function toDateOnly(value: Date): string {
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

/**
 * Data local do browser como `YYYY-MM-DD`, montada de ano/mês/dia. Nunca
 * `toISOString()` em um `Date` local: ele converte para UTC e, perto da
 * meia-noite, o dia muda.
 */
export function todayDateOnly(): string {
  const now = new Date();

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Uma passada pelo mês: entradas canceladas ficam fora de todo total e contagem. */
export function summarizeMonth(entries: Statement[]): MonthSummary {
  let inflow = 0;
  let outflow = 0;
  let settledInflow = 0;
  let settledOutflow = 0;
  let settledCount = 0;
  let activeCount = 0;

  for (const entry of entries) {
    if (entry.status === TransactionStatusMap.CANCELED) continue;

    const isSettled = entry.status === TransactionStatusMap.SETTLED;
    activeCount += 1;
    if (isSettled) settledCount += 1;

    // Direção desconhecida fica fora dos dois lados, a mesma regra de
    // `addToTotals` no extrato: somar no lado errado é pior do que não somar.
    if (entry.direction === TransactionDirectionMap.IN) {
      inflow += entry.value;
      if (isSettled) settledInflow += entry.value;
    } else if (entry.direction === TransactionDirectionMap.OUT) {
      outflow += entry.value;
      if (isSettled) settledOutflow += entry.value;
    }
  }

  return {
    inflow,
    outflow,
    expectedResult: inflow - outflow,
    settledInflow,
    settledOutflow,
    settledResult: settledInflow - settledOutflow,
    settledCount,
    activeCount,
  };
}

/** Mais urgente primeiro: data prevista crescente, depois nome (pt-BR). Ordena uma cópia. */
function toPendingGroup(entries: Statement[]): PendingGroup {
  const sorted = [...entries].sort(
    (left, right) => toDateOnly(left.expected_on).localeCompare(toDateOnly(right.expected_on))
      || left.name.localeCompare(right.name, 'pt-BR'),
  );

  return {
    items: sorted.slice(0, DASHBOARD_PENDING_LIMIT),
    remaining: Math.max(sorted.length - DASHBOARD_PENDING_LIMIT, 0),
  };
}

/**
 * Apenas entradas `PENDING`, divididas pela data prevista contra `today`
 * (`YYYY-MM-DD`, comparados como texto): antes de hoje é atrasada, de hoje em
 * diante é próxima.
 */
export function splitPending(
  entries: Statement[],
  today: string,
): { overdue: PendingGroup; upcoming: PendingGroup } {
  const overdue: Statement[] = [];
  const upcoming: Statement[] = [];

  for (const entry of entries) {
    if (entry.status !== TransactionStatusMap.PENDING) continue;

    if (toDateOnly(entry.expected_on) < today) {
      overdue.push(entry);
    } else {
      upcoming.push(entry);
    }
  }

  return { overdue: toPendingGroup(overdue), upcoming: toPendingGroup(upcoming) };
}

/** `part / whole`, ou `0` quando não há todo. Sempre entre 0 e 1 para entradas não negativas. */
export function shareOf(part: number, whole: number): number {
  return whole > 0 ? Math.min(part / whole, 1) : 0;
}

function breakdownLabel(
  entry: Statement,
  dimension: BreakdownDimension,
  unclassifiedLabel: string,
): string {
  return dimension === 'account' ? entry.account.name : (entry.category_name ?? unclassifiedLabel);
}

/**
 * Entradas de uma direção (`IN` ou `OUT`), não canceladas, agrupadas por
 * categoria (sem categoria soma sob o rótulo de "sem classificação") ou por
 * conta. Os grupos vêm por total decrescente (depois rótulo); os primeiros
 * `limit` são nomeados e o resto dobra numa única fatia `Outras`, sempre por
 * último, para o gráfico nunca passar de `limit + 1` fatias.
 *
 * `direction` é parâmetro em vez de uma função por direção: entradas e saídas
 * seguem exatamente a mesma regra de agrupamento, e duplicá-la faria as duas
 * versões divergirem na primeira correção.
 */
export function breakdownFlow(
  entries: Statement[],
  direction: TransactionDirectionEnum,
  dimension: BreakdownDimension,
  limit: number,
  unclassifiedLabel: string,
  othersLabel: string,
): FlowBreakdown {
  const totals = new Map<string, number>();
  let total = 0;

  for (const entry of entries) {
    if (entry.direction !== direction) continue;
    if (entry.status === TransactionStatusMap.CANCELED) continue;

    const label = breakdownLabel(entry, dimension, unclassifiedLabel);
    totals.set(label, (totals.get(label) ?? 0) + entry.value);
    total += entry.value;
  }

  const groups = [...totals.entries()].sort(
    ([leftLabel, leftTotal], [rightLabel, rightTotal]) =>
      rightTotal - leftTotal || leftLabel.localeCompare(rightLabel, 'pt-BR'),
  );

  const slices: DonutChartDatum[] = groups.slice(0, limit).map(([label, groupTotal]) => ({
    id: label,
    label,
    value: groupTotal,
  }));

  const othersTotal = groups.slice(limit).reduce((sum, [, groupTotal]) => sum + groupTotal, 0);
  if (othersTotal > 0) {
    slices.push({
      id: '__others__',
      label: othersLabel,
      value: othersTotal,
      muted: true,
    });
  }

  return { slices, total };
}

/** Saídas não canceladas agrupadas por categoria ou conta. Ver `breakdownFlow`. */
export function breakdownOutflow(
  entries: Statement[],
  dimension: BreakdownDimension,
  limit: number,
  unclassifiedLabel: string,
  othersLabel: string,
): FlowBreakdown {
  return breakdownFlow(
    entries,
    TransactionDirectionMap.OUT,
    dimension,
    limit,
    unclassifiedLabel,
    othersLabel,
  );
}

/** Entradas não canceladas agrupadas por categoria ou conta. Ver `breakdownFlow`. */
export function breakdownInflow(
  entries: Statement[],
  dimension: BreakdownDimension,
  limit: number,
  unclassifiedLabel: string,
  othersLabel: string,
): FlowBreakdown {
  return breakdownFlow(
    entries,
    TransactionDirectionMap.IN,
    dimension,
    limit,
    unclassifiedLabel,
    othersLabel,
  );
}

export type DashboardSummary = {
  summary: MonthSummary;
  pending: { overdue: PendingGroup; upcoming: PendingGroup };
  outflowByCategory: FlowBreakdown;
  outflowByAccount: FlowBreakdown;
  inflowByAccount: FlowBreakdown;
};

/**
 * Deriva todos os blocos do mês numa única passada sobre `entries`. Recebe os
 * rótulos traduzidos em vez de resolvê-los aqui, para as funções puras ficarem
 * testáveis sem provider de i18n.
 */
export function useDashboardSummary(
  entries: Statement[],
  labels: { unclassified: string; others: string },
): DashboardSummary {
  const { unclassified, others } = labels;

  // `today` é lido no corpo do hook, fora do `useMemo`: uma aba aberta
  // atravessando a meia-noite precisa reclassificar atrasadas/próximas no
  // próximo render, em vez de ficar com a data de ontem até o extrato mudar.
  const today = todayDateOnly();

  return useMemo(() => ({
    summary: summarizeMonth(entries),
    pending: splitPending(entries, today),
    outflowByCategory: breakdownOutflow(entries, 'category', DASHBOARD_BREAKDOWN_LIMIT, unclassified, others),
    outflowByAccount: breakdownOutflow(entries, 'account', DASHBOARD_BREAKDOWN_LIMIT, unclassified, others),
    inflowByAccount: breakdownInflow(entries, 'account', DASHBOARD_BREAKDOWN_LIMIT, unclassified, others),
  }), [entries, unclassified, others, today]);
}
