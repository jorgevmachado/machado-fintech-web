'use client';

import { useMemo } from 'react';

import { Select, useTranslationResolver } from '@fintech/ui';

import type { StatementPeriod } from '../../statement/hooks/use-statement-preferences';

/** Quantos anos para trás e para frente a lista oferece, contados do ano corrente. */
const YEARS_BACK = 10;
const YEARS_FORWARD = 5;

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

/**
 * Troca o mês mantendo o ano. Devolve `null` quando não há período escolhido
 * ou quando o valor recebido não é um mês: o seletor fica desabilitado nesse
 * estado, então isso protege contra um evento sintético, não contra a UI.
 *
 * Fora do componente para o caso inválido ser testável direto — dentro dele,
 * um `Select` desabilitado nunca emite a mudança.
 */
export function periodWithMonth(period: StatementPeriod | null, value: string): StatementPeriod | null {
  const month = Number(value);

  if (!period || !Number.isInteger(month)) {
    return null;
  }

  return { year: period.year, month };
}

/** Troca o ano mantendo o mês; mesmas garantias de `periodWithMonth`. */
export function periodWithYear(period: StatementPeriod | null, value: string): StatementPeriod | null {
  const year = Number(value);

  if (!period || !Number.isInteger(year)) {
    return null;
  }

  return { year, month: period.month };
}

/** Janela do seletor: só o ano, ou mês e ano. */
export type PeriodSelectorMode = 'year' | 'month';

export type PeriodSelectorProps = {
  /** Período selecionado; `null` mantém o seletor sem valor em vez de quebrar. */
  period: StatementPeriod | null;
  onChange: (period: StatementPeriod) => void;
  /**
   * `month` (padrão) mostra mês e ano; `year` mostra só o ano. O extrato é
   * sempre mensal e não passa esta prop.
   */
  mode?: PeriodSelectorMode;
  className?: string;
};

/**
 * Salto direto para um mês, com um seletor de mês e outro de ano.
 *
 * As setas de mês anterior/próximo continuam existindo ao lado: elas resolvem
 * o caso vizinho, e este seletor resolve o caso "quero março de 2025" sem
 * atravessar a lista inteira. Os dois escrevem no mesmo período do extrato,
 * então nunca divergem.
 *
 * Mês e ano são campos separados de propósito: com um único seletor de
 * "mês de ano", a lista cresceria junto com a janela de anos e a busca
 * precisaria casar duas informações ao mesmo tempo.
 *
 * Em `mode="year"` o mês não aparece — mas continua no `period` devolvido, para
 * a volta ao mensal reabrir no mês em que o usuário estava.
 */
export default function PeriodSelector({
  period,
  onChange,
  mode = 'month',
  className,
}: PeriodSelectorProps) {
  const { resolve } = useTranslationResolver();

  const monthOptions = useMemo(
    () =>
      MONTHS.map((month) => ({
        value: String(month),
        label: `transactions.series.month.${month}`,
      })),
    [],
  );

  /**
   * A janela é ancorada no ano corrente, não no ano selecionado: assim ela não
   * se desloca enquanto o usuário navega. O ano selecionado entra sempre, mesmo
   * que venha de um período antigo restaurado do storage.
   */
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<number>();

    for (let year = currentYear - YEARS_BACK; year <= currentYear + YEARS_FORWARD; year += 1) {
      years.add(year);
    }
    if (period) {
      years.add(period.year);
    }

    // Mais recente primeiro: o ano que se procura quase sempre está perto do atual.
    return [...years]
      .sort((left, right) => right - left)
      .map((year) => ({ value: String(year), label: String(year) }));
  }, [period]);

  function handleMonthChange(value: string) {
    const next = periodWithMonth(period, value);
    if (next) {
      onChange(next);
    }
  }

  function handleYearChange(value: string) {
    const next = periodWithYear(period, value);
    if (next) {
      onChange(next);
    }
  }

  return (
    <div className={['flex items-end gap-2', className ?? ''].join(' ').trim()}>
      {mode === 'month' ? (
        <div className="w-40">
          <Select
            name="period_month"
            size="sm"
            label={resolve('transactions.period.month_label')}
            aria-label={resolve('transactions.period.month_label')}
            uppercaseLabel={false}
            searchable
            searchPlaceholder={resolve('transactions.period.month_search')}
            placeholder={resolve('transactions.period.placeholder')}
            value={period ? String(period.month) : undefined}
            options={monthOptions}
            disabled={!period}
            onValueChange={handleMonthChange}
          />
        </div>
      ) : null}

      <div className="w-28">
        <Select
          name="period_year"
          size="sm"
          label={resolve('transactions.period.year_label')}
          aria-label={resolve('transactions.period.year_label')}
          uppercaseLabel={false}
          searchable
          searchPlaceholder={resolve('transactions.period.year_search')}
          placeholder={resolve('transactions.period.placeholder')}
          value={period ? String(period.year) : undefined}
          options={yearOptions}
          disabled={!period}
          onValueChange={handleYearChange}
        />
      </div>
    </div>
  );
}
