/**
 * Paleta categórica compartilhada pelos gráficos.
 *
 * Escolhida para passar 3:1 (mínimo para objeto gráfico) tanto sobre
 * `--app-surface` claro (`#ffffff`) quanto escuro (`#17233d`).
 *
 * A faixa de luminância que satisfaz os dois é estreita (0.152–0.300), então
 * três cores saíram: `amber-500` (`#f59e0b`, 2.15:1 no claro) virou
 * `amber-600`; `indigo-600` (`#4f46e5`, 2.70:1 no escuro) virou `indigo-500`;
 * `violet-600` (`#9333ea`, 2.90:1 no escuro) virou `violet-500`.
 *
 * Vive fora de `bar-chart/` porque o `DonutChart` usa a mesma paleta: duas
 * listas separadas divergiriam na primeira correção de contraste.
 */
export const CHART_COLORS = [
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#dc2626',
  '#a855f7',
  '#0891b2',
  '#ea580c',
  '#6366f1',
  '#0d9488',
  '#c026d3',
];

/**
 * Neutro para a fatia "resto" (`Outras`): não é mais uma identidade, é o que
 * sobrou, então não recebe cor categórica.
 *
 * `#64748b` foi medido nos dois fundos: 4.76:1 sobre `--app-surface` claro e
 * 3.27:1 sobre o escuro, ambos acima do mínimo de 3:1. Precisa ser literal:
 * `fill` de `<Cell>` é atributo de apresentação SVG, onde `var()` não resolve.
 */
export const CHART_MUTED_COLOR = '#64748b';
