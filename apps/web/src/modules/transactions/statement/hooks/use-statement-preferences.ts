'use client';
import { useCallback ,useState ,useSyncExternalStore } from 'react';

import { useUI } from '@fintech/ui';

import type { TStatementFilter } from '../services/bff';
import useLocalStorage from '@/src/hooks/storage';
import {
  isDirection ,
  isTransactionStatus,
} from '@/src/modules/transactions/transaction/enum';

/** O rótulo do mês segue o idioma da UI; o padrão cobre chamadas fora de componente. */
type StatementLocale = 'en-US' | 'pt-BR' | 'es-UE';

export type StatementView = 'table' | 'cards';

export type StatementGrouping = 'date' | 'account' | 'category' | 'subcategory';

export type StatementPreferences = {
  version: 1;
  view: StatementView;
  grouping: StatementGrouping;
  filtersOpen: boolean;
  filters: TStatementFilter;
};

const CARDS_VIEW_MAX_WIDTH = 1024;

export type StatementFilterName = keyof TStatementFilter;

/** Mês selecionado na tela: ano cheio e mês humano (1–12), sem depender de `Date`. */
export type StatementPeriod = { year: number; month: number };

export const STATEMENT_PREFERENCES_STORAGE_KEY = 'fintech:statement-preferences';

export const STATEMENT_VIEW_LABELS: Record<StatementView, string> = {
  table: 'transactions.statement.view.table',
  cards: 'transactions.statement.view.cards',
};

export const STATEMENT_GROUPING_LABELS: Record<StatementGrouping, string> = {
  date: 'transactions.statement.grouping.date',
  account: 'transactions.statement.grouping.account',
  category: 'transactions.statement.grouping.category',
  subcategory: 'transactions.statement.grouping.subcategory',
};

export const STATEMENT_VIEWS = Object.keys(STATEMENT_VIEW_LABELS) as StatementView[];

export const STATEMENT_GROUPINGS = Object.keys(STATEMENT_GROUPING_LABELS) as StatementGrouping[];

const MONTH_LABEL_FORMATTERS = new Map<StatementLocale, Intl.DateTimeFormat>();

function monthLabelFormatter(locale: StatementLocale): Intl.DateTimeFormat {
  const cached = MONTH_LABEL_FORMATTERS.get(locale);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  MONTH_LABEL_FORMATTERS.set(locale, formatter);
  return formatter;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `YYYY-MM-DD` of a calendar day, built from its parts so no time zone can shift it. */
function toDateOnly(year: number, month: number, day: number): string {
  return `${pad(year)}-${pad(month)}-${pad(day)}`;
}

/** Reads the year and the human month (1–12) out of a `YYYY-MM-DD` string, without a `Date`. */
export function parseDateOnly(value?: string): { year: number; month: number } | null {
  const parts = (value ?? '').split('-');
  // `split` nunca devolve array vazio: o primeiro elemento existe sempre.
  const parsedYear = Number.parseInt(parts[0] as string, 10);
  const parsedMonth = Number.parseInt(parts[1] ?? '', 10);

  if (!Number.isInteger(parsedYear) || !Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    return null;
  }

  return { year: parsedYear, month: parsedMonth };
}

/** First and last day of a month, `YYYY-MM-DD`, without going through `Date#toISOString`. */
export function monthRange(year: number, month: number): { start_date: string; end_date: string } {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return { start_date: toDateOnly(year, month, 1), end_date: toDateOnly(year, month, lastDay) };
}

/**
 * Primeiro e último dia do ano, `YYYY-MM-DD`. É a janela do dashboard anual: o
 * backend recusa período acima de 366 dias, e um ano comum tem 365 (bissexto,
 * 366) — o ano inteiro cabe exatamente no limite.
 */
export function yearRange(year: number): { start_date: string; end_date: string } {
  return { start_date: toDateOnly(year, 1, 1), end_date: toDateOnly(year, 12, 31) };
}

/** Moves the month by `delta` months, rolling the year over. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const absoluteIndex = year * 12 + (month - 1) + delta;

  return { year: Math.floor(absoluteIndex / 12), month: (((absoluteIndex % 12) + 12) % 12) + 1 };
}

/** Long label of the month the period starts on, e.g. `setembro de 2026`. */
export function formatMonthLabel(startDate?: string, locale: StatementLocale = 'pt-BR'): string {
  const parsed = parseDateOnly(startDate);
  if (!parsed) return '';

  return monthLabelFormatter(locale).format(new Date(Date.UTC(parsed.year, parsed.month - 1, 1)));
}

/** Rótulo do ano da data inicial, sem `Intl`: o ano é só o primeiro bloco de `YYYY-MM-DD`. */
export function formatYearLabel(startDate?: string): string {
  const parsed = parseDateOnly(startDate);

  return parsed ? String(parsed.year) : '';
}

/** Default period of the statement: the current month. */
export function createDefaultPeriod(): { start_date: string; end_date: string } {
  const now = new Date();

  return monthRange(now.getFullYear(), now.getMonth() + 1);
}

function createDefaultFilters(): TStatementFilter {
  return createDefaultPeriod();
}

function createDefaultPreferences(): StatementPreferences {
  const isNarrowScreen = typeof window !== 'undefined' && window.innerWidth < CARDS_VIEW_MAX_WIDTH;

  return {
    version: 1,
    view: isNarrowScreen ? 'cards' : 'table',
    grouping: 'account',
    filtersOpen: false,
    filters: createDefaultFilters(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isStatementView(value: unknown): value is StatementView {
  return typeof value === 'string' && (STATEMENT_VIEWS as readonly string[]).includes(value);
}

export function isStatementGrouping(value: unknown): value is StatementGrouping {
  return typeof value === 'string' && (STATEMENT_GROUPINGS as readonly string[]).includes(value);
}

function invalidPreferences(reason: string): never {
  throw new Error(`Invalid statement preferences: ${reason}`);
}

/** `YYYY-MM-DD` completo e com data real (o `Date` normaliza `2026-02-31`, então o texto é reconferido). */
function isDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  // O regex acima garante as três partes: o `split` nunca devolve menos que isso.
  const [year, month, day] = value.split('-') as [string, string, string];
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  return toDateOnly(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate()) === value;
}

/** Reads the stored period, falling back to the current month when it is missing or malformed. */
function parsePeriod(value: Record<string, unknown>): { start_date: string; end_date: string } {
  const { start_date, end_date } = value;

  if (!isDateOnly(start_date) || !isDateOnly(end_date) || start_date > end_date) {
    return createDefaultPeriod();
  }

  return { start_date, end_date };
}

/**
 * Reads only the known filters. An invalid filter discards the whole object, so
 * a half-restored choice never reaches the first request.
 *
 * The period is restored from the storage when it is a valid `YYYY-MM-DD` pair:
 * it is the month selected in the dashboard, and dropping it would send the
 * first request of a reload back to the current month — a different month than
 * the one the user was looking at.
 */
function parseFilters(value: unknown): TStatementFilter {
  if (!isRecord(value)) return invalidPreferences('filters');

  const { direction, status, account_id, credit_card_id, only_credit_card } = value;
  const period = parsePeriod(value);

  const filters: TStatementFilter = { ...period };

  if (direction !== undefined) {
    if (!isDirection(direction)) return invalidPreferences('direction');
    filters.direction = direction;
  }
  if (status !== undefined) {
    if (!isTransactionStatus(status)) return invalidPreferences('status');
    filters.status = status;
  }
  if (account_id !== undefined) {
    if (!isNonEmptyString(account_id)) return invalidPreferences('account_id');
    filters.account_id = account_id;
  }
  if (credit_card_id !== undefined) {
    if (!isNonEmptyString(credit_card_id)) return invalidPreferences('credit_card_id');
    filters.credit_card_id = credit_card_id;
  }
  if (only_credit_card !== undefined) {
    if (only_credit_card !== true) return invalidPreferences('only_credit_card');
    filters.only_credit_card = true;
  }
  if (filters.credit_card_id && filters.only_credit_card) return invalidPreferences('credit card filters together');

  return filters;
}

function withFilter<TName extends StatementFilterName>(
  filters: TStatementFilter,
  name: TName,
  value: TStatementFilter[TName],
): TStatementFilter {
  const next: TStatementFilter = { ...filters };
  delete next[name];

  if (value !== undefined && value !== false && value !== '') {
    next[name] = value;
  }
  if (name === 'credit_card_id' && next.credit_card_id) delete next.only_credit_card;
  if (name === 'only_credit_card' && next.only_credit_card) delete next.credit_card_id;

  return next;
}

export function deserializeStatementPreferences(rawValue: string): StatementPreferences {
  const parsed: unknown = JSON.parse(rawValue);

  if (!isRecord(parsed) || parsed.version !== 1) return invalidPreferences('version');
  if (!isStatementView(parsed.view)) return invalidPreferences('view');
  if (!isStatementGrouping(parsed.grouping)) return invalidPreferences('grouping');
  if (typeof parsed.filtersOpen !== 'boolean') return invalidPreferences('filtersOpen');

  return {
    version: 1,
    view: parsed.view,
    grouping: parsed.grouping,
    filtersOpen: parsed.filtersOpen,
    filters: parseFilters(parsed.filters),
  };
}

/**
 * O gate de hidratação não observa nada: só precisa que servidor e cliente
 * discordem uma vez, e o React já relê o snapshot do cliente após hidratar.
 */
const subscribeToNothing = (): (() => void) => () => {};
const getClientHydrated = (): boolean => true;
const getServerHydrated = (): boolean => false;

export default function useStatementPreferences() {
  const { locale } = useUI();
  const [defaultPreferences] = useState(createDefaultPreferences);
  const [preferences, setPreferences] = useLocalStorage<StatementPreferences>(
    STATEMENT_PREFERENCES_STORAGE_KEY,
    defaultPreferences,
    { deserialize: deserializeStatementPreferences },
  );

  const setView = useCallback(
    (view: StatementView) => setPreferences((current) => ({ ...current, view })),
    [setPreferences],
  );

  const setGrouping = useCallback(
    (grouping: StatementGrouping) => setPreferences((current) => ({ ...current, grouping })),
    [setPreferences],
  );

  const toggleFilters = useCallback(
    () => setPreferences((current) => ({ ...current, filtersOpen: !current.filtersOpen })),
    [setPreferences],
  );

  const setFilter = useCallback(
    <TName extends StatementFilterName>(name: TName, value: TStatementFilter[TName]) =>
      setPreferences((current) => ({ ...current, filters: withFilter(current.filters, name, value) })),
    [setPreferences],
  );

  /** Moves the period by `delta` months, keeping the filters of the screen. */
  const shiftPeriod = useCallback(
    (delta: number) =>
      setPreferences((current) => {
        const now = new Date();
        // Um `start_date` corrompido no storage parte do mês corrente, nunca de um período vazio.
        const parsed = parseDateOnly(current.filters.start_date)
          ?? { year: now.getFullYear(), month: now.getMonth() + 1 };
        const next = shiftMonth(parsed.year, parsed.month, delta);
        return { ...current, filters: { ...current.filters, ...monthRange(next.year, next.month) } };
      }),
    [setPreferences],
  );

  /**
   * Salta direto para um mês escolhido no seletor. Mesmo destino do
   * `shiftPeriod`, mas sem passar pelos meses intermediários; um mês fora de
   * 1–12 é ignorado em vez de gerar um período inválido.
   */
  const setPeriod = useCallback(
    ({ year, month }: StatementPeriod) => {
      if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return;
      }

      setPreferences((current) => ({
        ...current,
        filters: { ...current.filters, ...monthRange(year, month) },
      }));
    },
    [setPreferences],
  );

  const clearFilters = useCallback(
    () =>
      setPreferences((current) => {
        const period = { start_date: current.filters.start_date, end_date: current.filters.end_date };
        return { ...current, filters: period };
      }),
    [setPreferences],
  );

  /**
   * O período gravado é lido no inicializador do `useState`, então no servidor o
   * rótulo é o mês corrente e no primeiro render do cliente já é o mês
   * restaurado: o texto divergiria na hidratação (aviso do React e troca
   * visível no título da tela).
   *
   * O gate repete no primeiro render do cliente exatamente o que o servidor
   * pintou e só então mostra o mês real. Ele adia **apenas o texto**:
   * `preferences` continua vindo do storage desde o início, senão a requisição
   * do extrato sairia com o período errado e seria refeita.
   *
   * `useSyncExternalStore` e não `useState` + efeito: o snapshot do servidor é
   * `false` e o do cliente `true`, então o React lê o segundo logo após hidratar
   * sem um `setState` dentro de efeito (que encadearia renders).
   */
  const isHydrated = useSyncExternalStore(
    subscribeToNothing,
    getClientHydrated,
    getServerHydrated,
  );

  const monthLabel = formatMonthLabel(
    (isHydrated ? preferences : defaultPreferences).filters.start_date,
    locale,
  );

  /**
   * Período escolhido, já em ano/mês. Sai do mesmo gate de hidratação do
   * rótulo: no servidor o seletor pinta o mês corrente e só depois assume o
   * período restaurado, sem divergir da hidratação.
   */
  const period = parseDateOnly((isHydrated ? preferences : defaultPreferences).filters.start_date);

  return {
    preferences,
    monthLabel,
    period,
    setView,
    setGrouping,
    toggleFilters,
    setFilter,
    shiftPeriod,
    setPeriod,
    clearFilters,
  };
}