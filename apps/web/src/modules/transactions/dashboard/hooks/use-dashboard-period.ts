'use client';
import { useCallback, useMemo, useState } from 'react';

import useStatementPreferences, {
  yearRange,
} from '../../statement/hooks/use-statement-preferences';

import type { TStatementFilter } from '../../statement/services/bff';
import type { StatementPeriod } from '../../statement/hooks/use-statement-preferences';

/** Janela do dashboard: o ano inteiro ou um mês dele. */
export type DashboardMode = 'year' | 'month';

export type DashboardPeriod = {
  /** `year` é o padrão da Home; `month` restringe ao mês escolhido. */
  mode: DashboardMode;
  setMode: (mode: DashboardMode) => void;
  /** Rótulo do período: o ano, ou o mês por extenso. */
  periodLabel: string;
  /** Ano e mês selecionados, para o seletor de período. */
  period: StatementPeriod | null;
  /** Só as datas do período: os demais filtros do extrato não valem aqui. */
  filters: TStatementFilter;
  previousPeriod: () => void;
  nextPeriod: () => void;
  setPeriod: (period: StatementPeriod) => void;
};

/**
 * O período do dashboard sai de `useStatementPreferences`, a única fonte de
 * verdade, para as duas telas nunca mostrarem meses diferentes.
 *
 * O **modo** (ano ou mês) é estado local e não persiste: guardá-lo no storage
 * versionado do extrato mudaria um contrato compartilhado e reintroduziria o
 * mismatch de hidratação — o servidor pintaria `year` e o cliente, `month`, com
 * um fetch extra a cada reload. A Home abre sempre no ano, como pedido.
 *
 * O filtro enviado ao extrato leva **apenas** o período. Direção, situação,
 * conta e cartão são escolhas da tela de extrato; herdá-las aqui faria os
 * indicadores do período mentirem.
 */
export default function useDashboardPeriod(): DashboardPeriod {
  const { monthLabel, period, preferences, shiftPeriod, setPeriod } = useStatementPreferences();
  const [mode, setMode] = useState<DashboardMode>('year');

  // O ano sai do período, não da data inicial: o mesmo `period` alimenta o
  // seletor e o rótulo, e assim os dois nunca discordam.
  const year = period?.year ?? new Date().getFullYear();

  const filters = useMemo<TStatementFilter>(() => {
    if (mode === 'year') {
      return yearRange(year);
    }

    // Em modo mês o par de datas do extrato já é o mês escolhido.
    return { start_date: preferences.filters.start_date, end_date: preferences.filters.end_date };
  }, [mode, year, preferences.filters.start_date, preferences.filters.end_date]);

  /** Avança o período de uma unidade do modo: um ano, ou um mês. */
  const shiftPeriodBy = useCallback(
    (delta: number) => {
      if (mode === 'month') {
        shiftPeriod(delta);
        return;
      }

      // O mês atual é preservado porque o modo ano não tem mês próprio para
      // escolher; voltar ao mensal cai no mês em que o usuário estava.
      setPeriod({ year: year + delta, month: period?.month ?? 1 });
    },
    [mode, period?.month, setPeriod, shiftPeriod, year],
  );

  const previousPeriod = useCallback(() => shiftPeriodBy(-1), [shiftPeriodBy]);
  const nextPeriod = useCallback(() => shiftPeriodBy(1), [shiftPeriodBy]);

  const periodLabel = mode === 'year' ? String(year) : monthLabel;

  return {
    mode,
    setMode,
    periodLabel,
    period,
    filters,
    previousPeriod,
    nextPeriod,
    setPeriod,
  };
}
