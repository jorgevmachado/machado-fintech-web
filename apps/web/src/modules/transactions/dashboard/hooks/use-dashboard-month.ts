'use client';
import { useCallback, useMemo } from 'react';

import useStatementPreferences from '../../statement/hooks/use-statement-preferences';

import type { TStatementFilter } from '../../statement/services/bff';

export type DashboardMonth = {
  /** Rótulo longo do mês selecionado, no idioma da UI. */
  monthLabel: string;
  /** Período do mês, só com as datas: os demais filtros do extrato não valem aqui. */
  filters: TStatementFilter;
  previousMonth: () => void;
  nextMonth: () => void;
};

/**
 * O mês do dashboard é o mesmo do extrato: sai de `useStatementPreferences`, a
 * única fonte de verdade, para as duas telas nunca mostrarem meses diferentes.
 *
 * O filtro enviado ao extrato leva **apenas** o período. Direção, situação,
 * conta e cartão são escolhas da tela de extrato; herdá-las aqui faria os
 * indicadores do mês mentirem.
 */
export default function useDashboardMonth(): DashboardMonth {
  const { monthLabel, preferences, shiftPeriod } = useStatementPreferences();

  const { start_date, end_date } = preferences.filters;

  const filters = useMemo<TStatementFilter>(
    () => ({ start_date, end_date }),
    [start_date, end_date],
  );

  const previousMonth = useCallback(() => shiftPeriod(-1), [shiftPeriod]);
  const nextMonth = useCallback(() => shiftPeriod(1), [shiftPeriod]);

  return { monthLabel, filters, previousMonth, nextMonth };
}
