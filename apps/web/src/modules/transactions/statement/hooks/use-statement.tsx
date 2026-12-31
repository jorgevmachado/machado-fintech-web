'use client';
import { useCallback, useEffect, useState } from 'react';

import { useAlert } from '@fintech/ui';

import { TransactionDirectionMap, TransactionStatusMap } from '../../transaction/enum';
import { Statement } from '../schemas';
import { statementBffService } from '../services/bff';

import type { TStatementFilter } from '../services/bff';

const messagePrefix = 'transactions.statement';

export type StatementGrouping = 'date' | 'account' | 'category' | 'subcategory';

/**
 * Somas do grupo por direção. O sentido mora no campo (`inflow`/`outflow`), não
 * no sinal, então um valor negativo só aparece se a própria entrada vier
 * negativa da API — o cabeçalho renderiza o módulo e mantém o `+`/`-` do lado.
 */
export type StatementGroupTotals = { inflow: number; outflow: number };

export type StatementEntryGroup = {
  key: string;
  label: string;
  items: Statement[];
  totals: StatementGroupTotals;
};

type KeyedGrouping = Exclude<StatementGrouping, 'date'>;

export const UNCLASSIFIED_GROUP_LABEL = 'transactions.statement.unclassified';

const UNCLASSIFIED_GROUP_KEY = '__unclassified__';

/** Locale da UI; o padrão cobre quem chama fora de um componente React. */
type StatementLocale = 'en-US' | 'pt-BR' | 'es-UE';

const DATE_LABEL_FORMATTERS = new Map<StatementLocale, Intl.DateTimeFormat>();

function dateLabelFormatter(locale: StatementLocale): Intl.DateTimeFormat {
  const cached = DATE_LABEL_FORMATTERS.get(locale);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  DATE_LABEL_FORMATTERS.set(locale, formatter);
  return formatter;
}

export function formatDayLabel(value: Date, locale: StatementLocale = 'pt-BR'): string {
  return dateLabelFormatter(locale).format(value);
}

/** `dd/mm/aaaa` de um valor date-only, lido em UTC para nenhum fuso mover o dia. */
export function formatDateOnly(value: Date, locale: StatementLocale = 'pt-BR'): string {
  return dateLabelFormatter(locale).format(value);
}

function sameDay(left?: Date, right?: Date): boolean {
  return (
    left !== undefined &&
    right !== undefined &&
    left.getTime() === right.getTime()
  );
}

function emptyTotals(): StatementGroupTotals {
  return { inflow: 0, outflow: 0 };
}

/**
 * Soma uma entrada no acumulado do grupo. Cancelada não entra em total nenhum —
 * a mesma regra de `summarizeMonth`, para cabeçalho e dashboard contarem igual.
 *
 * Uma direção desconhecida fica fora dos dois lados: em número financeiro o
 * seguro é não somar do que somar no lado errado.
 */
function addToTotals(totals: StatementGroupTotals, entry: Statement): void {
  if (entry.status === TransactionStatusMap.CANCELED) return;

  if (entry.direction === TransactionDirectionMap.IN) {
    totals.inflow += entry.value;
  } else if (entry.direction === TransactionDirectionMap.OUT) {
    totals.outflow += entry.value;
  }
}

function groupByDate(items: Statement[]): StatementEntryGroup[] {
  const groups: StatementEntryGroup[] = [];

  for (const entry of items) {
    const lastGroup = groups.at(-1);
    const opensDay = !lastGroup || !sameDay(lastGroup.items[0]?.expected_on, entry.expected_on);
    // Referência do grupo que recebe a entrada: o novo quando o dia abre, o
    // último quando ele continua. Evita repetir `at(-1)` e o `!` a cada item.
    const current = opensDay
      ? {
          // O índice mantém as chaves únicas mesmo se um dia aparecer duas vezes.
          key: `${entry.expected_on.toISOString()}#${groups.length}`,
          label: formatDayLabel(entry.expected_on),
          items: [entry],
          totals: emptyTotals(),
        }
      : lastGroup;

    if (opensDay) groups.push(current);
    else current.items.push(entry);

    addToTotals(current.totals, entry);
  }

  return groups;
}

/** `Categoria › Subcategoria`, ou a parte que existir; `null` quando não há classificação. */
export function formatClassification(entry: Pick<Statement, 'category_name' | 'subcategory_name'>): string | null {
  const parts = [entry.category_name, entry.subcategory_name].filter(Boolean);
  return parts.length > 0 ? parts.join(' › ') : null;
}

function resolveGroup(entry: Statement, grouping: KeyedGrouping): { key: string; label: string } | null {
  switch (grouping) {
    case 'account':
      return { key: entry.account.id, label: entry.account.name };
    case 'category':
      return entry.category_name ? { key: entry.category_name, label: entry.category_name } : null;
    case 'subcategory':
      return entry.subcategory?.id
        ? { key: entry.subcategory.id, label: formatClassification(entry) ?? UNCLASSIFIED_GROUP_LABEL }
        : null;
  }
}

function groupByKey(items: Statement[], grouping: KeyedGrouping): StatementEntryGroup[] {
  const groups = new Map<string, StatementEntryGroup>();
  const unclassified: StatementEntryGroup = {
    key: UNCLASSIFIED_GROUP_KEY,
    label: UNCLASSIFIED_GROUP_LABEL,
    items: [],
    totals: emptyTotals(),
  };

  for (const entry of items) {
    const resolved = resolveGroup(entry, grouping);
    if (!resolved) {
      unclassified.items.push(entry);
      addToTotals(unclassified.totals, entry);
      continue;
    }

    const group = groups.get(resolved.key);
    if (group) {
      group.items.push(entry);
      addToTotals(group.totals, entry);
    } else {
      const created: StatementEntryGroup = { ...resolved, items: [entry], totals: emptyTotals() };
      addToTotals(created.totals, entry);
      groups.set(resolved.key, created);
    }
  }

  const sorted = [...groups.values()].sort((left, right) => left.label.localeCompare(right.label, 'pt-BR'));
  return unclassified.items.length > 0 ? [...sorted, unclassified] : sorted;
}

/**
 * Agrupamento só de apresentação do extrato em tela. Nunca reordena as entradas
 * dentro de um grupo, que já chegam da API na ordem dela.
 */
export function groupStatementEntries(items: Statement[], grouping: StatementGrouping): StatementEntryGroup[] {
  return grouping === 'date' ? groupByDate(items) : groupByKey(items, grouping);
}

/** Resposta da requisição identificada por `key`; o loading deriva da chave atual, não de um efeito. */
type StatementRequestState = {
  key: string;
  items: Statement[];
  total: number;
  error: string | null;
};

const INITIAL_STATE: StatementRequestState = { key: '', items: [], total: 0, error: null };

function toRequestKey(filters: TStatementFilter): string {
  return JSON.stringify([
    filters.start_date,
    filters.end_date,
    filters.search ?? '',
    filters.direction ?? '',
    filters.status ?? '',
    filters.account_id ?? '',
    filters.credit_card_id ?? '',
    filters.only_credit_card === true,
  ]);
}

/**
 * O período inteiro numa requisição, sem página: mudar período ou filtro torna a
 * resposta anterior obsoleta, e `refresh` pede o mesmo extrato de novo.
 */
export default function useStatement(filters: TStatementFilter) {
  const { showAlert } = useAlert();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<StatementRequestState>(INITIAL_STATE);

  const requestKey = `${toRequestKey(filters)}#${reloadCount}`;

  useEffect(() => {
    let isCurrent = true;

    statementBffService.fetchList(filters).then(
      (response) => {
        if (!isCurrent) return;

        if (response.isFailure) {
          showAlert({ variant: 'error', message: response.errors.join(' ') });
          setState({ key: requestKey, items: [], total: 0, error: response.errors.join(' ') });
          return;
        }

        const items = response.instance ?? [];
        setState({ key: requestKey, items, total: items.length, error: null });
      },
      () => {
        if (!isCurrent) return;

        const message = 'transactions.statement.error.load';
        showAlert({ variant: 'error', message });
        setState({ key: requestKey, items: [], total: 0, error: message });
      },
    );

    // Uma requisição mais nova (ou o unmount) torna esta resposta obsoleta.
    return () => {
      isCurrent = false;
    };
  }, [filters, requestKey, showAlert]);

  const isCurrentResponse = state.key === requestKey;

  const refresh = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  return {
    entries: isCurrentResponse ? state.items : [],
    total: isCurrentResponse ? state.total : 0,
    isLoading: !isCurrentResponse,
    error: isCurrentResponse ? state.error : null,
    refresh,
  };
}

export { messagePrefix };