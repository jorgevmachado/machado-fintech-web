export type DonutChartDatum = {
  /** Identidade estável da fatia dentro do gráfico. */
  id: string;
  label: string;
  value: number;
  /**
   * Fatia "resto" (ex.: `Outras`): recebe o neutro em vez da cor categórica,
   * porque não é mais uma identidade — é o que sobrou.
   */
  muted?: boolean;
};

export type DonutChartProps = {
  data: Array<DonutChartDatum>;
  /** Diâmetro do gráfico em px. */
  size?: number;
  /**
   * Espessura do anel como fração do raio externo (0–1).
   * `0.32` deixa o furo interno com 68% do raio, como no original.
   */
  thickness?: number;
  /** Paleta categórica. Default: `CHART_COLORS`, validada nos dois temas. */
  colors?: Array<string>;
  valueFormatter?: (value: number) => string;
  /** `share` chega em 0–1. */
  percentFormatter?: (share: number) => string;
  /** Rótulo do centro quando nenhuma fatia está ativa. */
  centerLabel?: string;
  /**
   * Valor mostrado no centro quando nada está ativo. Se ausente, a soma dos
   * `value` passa pelo `valueFormatter`.
   */
  totalLabel?: string;
  /** Texto da caixa quando `data` está vazio. */
  emptyText?: string;
  /** Nome acessível do gráfico. */
  ariaLabel?: string;
};
