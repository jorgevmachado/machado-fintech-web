'use client';

import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';

import { CHART_COLORS, CHART_MUTED_COLOR } from '../palette';

import type { DonutChartDatum, DonutChartProps } from './types';

const DEFAULT_SIZE = 208;
const DEFAULT_THICKNESS = 0.32;

/** Opacidade das fatias que não estão em foco: o destaque vem da diferença, não de outra cor. */
const INACTIVE_OPACITY = 0.35;

function defaultValueFormatter(value: number): string {
  return String(value);
}

function defaultPercentFormatter(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/**
 * Rosca de um único nível com legenda que nomeia cada fatia.
 *
 * Sem `Card`, sem título e sem header: isso é responsabilidade de quem usa, para
 * o componente servir a qualquer tela. O que ele garante é a interação — passar o
 * mouse (ou focar pelo teclado) numa fatia ou numa linha da legenda destaca as
 * duas e mostra os números daquela fatia no centro; sem foco, o centro mostra o
 * total.
 */
export default function DonutChart({
  data,
  size = DEFAULT_SIZE,
  thickness = DEFAULT_THICKNESS,
  colors = CHART_COLORS,
  valueFormatter = defaultValueFormatter,
  percentFormatter = defaultPercentFormatter,
  centerLabel = '',
  totalLabel,
  emptyText = '',
  ariaLabel,
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = data.reduce((sum, datum) => sum + datum.value, 0);
  const activeDatum = data.find((datum) => datum.id === activeId) ?? null;

  function colorOf(datum: DonutChartDatum, index: number): string {
    if (datum.muted === true) return CHART_MUTED_COLOR;

    return colors[index % colors.length] ?? CHART_MUTED_COLOR;
  }

  function shareOf(datum: DonutChartDatum): number {
    return total > 0 ? datum.value / total : 0;
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] px-4 py-12 text-sm text-[color:var(--app-text-muted,#64748b)]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center gap-6 @md:flex-row">
      {/*
        `role="img"` fica só no anel: ele torna toda a subárvore apresentacional,
        então envolvê-lo na legenda esconderia os valores e o `aria-live` do
        centro de qualquer leitor de tela.
      */}
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <div role="img" aria-label={ariaLabel} className="size-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="label"
                innerRadius={`${(1 - thickness) * 100}%`}
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                paddingAngle={data.length > 1 ? 2 : 0}
                cornerRadius={4}
                stroke="none"
                onMouseEnter={(_, index) => setActiveId(data[index]?.id ?? null)}
                onMouseLeave={() => setActiveId(null)}
              >
                {data.map((datum, index) => (
                  <Cell
                    key={datum.id}
                    fill={colorOf(datum, index)}
                    opacity={activeId === null || activeId === datum.id ? 1 : INACTIVE_OPACITY}
                    className="cursor-pointer outline-none transition-opacity"
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/*
          O centro é irmão do `role="img"`, não filho: dentro dele seria
          apresentacional e o `aria-live` nunca anunciaria a fatia ativa.
        */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center"
        >
          <span className="max-w-full truncate text-[11px] font-medium uppercase tracking-wide text-[color:var(--app-text-muted,#64748b)]">
            {activeDatum ? activeDatum.label : centerLabel}
          </span>
          <span className="text-lg font-bold text-[color:var(--app-text-strong,#020617)]">
            {activeDatum ? valueFormatter(activeDatum.value) : (totalLabel ?? valueFormatter(total))}
          </span>
          {activeDatum ? (
            <span className="text-xs text-[color:var(--app-text-muted,#64748b)]">
              {percentFormatter(shareOf(activeDatum))}
            </span>
          ) : null}
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-1">
        {data.map((datum, index) => {
          const isActive = activeId === datum.id;

          return (
            <li
              key={datum.id}
              tabIndex={0}
              onMouseEnter={() => setActiveId(datum.id)}
              onMouseLeave={() => setActiveId(null)}
              onFocus={() => setActiveId(datum.id)}
              onBlur={() => setActiveId(null)}
              className={`rounded-lg px-2.5 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent-border,#3b82f6)] ${
                isActive
                  ? 'bg-[color:var(--app-surface-hover,rgba(241,245,249,0.7))]'
                  : 'hover:bg-[color:var(--app-surface-hover,rgba(241,245,249,0.7))]'
              }`}
            >
              <div className="flex items-center gap-2.5 text-sm">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: colorOf(datum, index) }}
                />
                <span className="min-w-0 flex-1 truncate text-[color:var(--app-text,#0f172a)]">
                  {datum.label}
                </span>
                <span className="shrink-0 tabular-nums text-[color:var(--app-text-strong,#020617)]">
                  {valueFormatter(datum.value)}
                </span>
                <span className="w-10 shrink-0 text-right text-xs tabular-nums text-[color:var(--app-text-muted,#64748b)]">
                  {percentFormatter(shareOf(datum))}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
