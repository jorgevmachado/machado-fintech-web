'use client';

import { Fragment } from 'react';

import { useTranslationResolver, useUI } from '@fintech/ui';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components';

import { formatClassification, formatDateOnly } from '../../hooks/use-statement';
import GroupCount from '../group-count/GroupCount';
import GroupTotals from '../group-totals/GroupTotals';
import RecurrenceSign from '../recurrence-sign/RecurrenceSign';
import SettleToggleButton from '../settle-toggle-button/SettleToggleButton';
import TransactionAmount from '../transaction-amount/TransactionAmount';
import TransactionStatusBadge from '../transaction-status-badge/TransactionStatusBadge';

import type { StatementEntryGroup, StatementGrouping } from '../../hooks/use-statement';
import type { Statement } from '../../schemas';
import type { KeyboardEvent } from 'react';

export type StatementTableProps = {
  groups: StatementEntryGroup[];
  grouping: StatementGrouping;
  togglingId: string | null;
  onToggleSettled: (entry: Statement) => void;
  onOpen: (entry: Statement) => void;
};

export function openOnActivationKey(event: KeyboardEvent<HTMLElement>, open: () => void) {
  if (event.target !== event.currentTarget) return;

  if (event.key === 'Enter') {
    open();
  } else if (event.key === ' ') {
    // Space would scroll the page.
    event.preventDefault();
    open();
  }
}

/** Dense statement view: group headers spanning the row and clickable entry rows (standalone transactions and series occurrences). */
export default function StatementTable({ groups, grouping, togglingId, onToggleSettled, onOpen }: StatementTableProps) {
  const { resolve } = useTranslationResolver();
  const { locale } = useUI();
  // The group header already names the day when grouping by date.
  const showDateColumn = grouping !== 'date';
  const columnCount = showDateColumn ? 7 : 6;

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-12 pl-1">
            <span className="sr-only">{resolve('transactions.statement.table.settle')}</span>
          </TableHead>
          {showDateColumn ? (
            <TableHead className="w-28">{resolve('transactions.statement.table.date')}</TableHead>
          ) : null}
          <TableHead>{resolve('transactions.statement.table.name')}</TableHead>
          <TableHead className="hidden md:table-cell">{resolve('transactions.statement.table.account')}</TableHead>
          <TableHead className="hidden lg:table-cell">{resolve('transactions.statement.table.classification')}</TableHead>
          <TableHead className="text-right">{resolve('transactions.statement.table.value')}</TableHead>
          <TableHead className="pr-1">{resolve('transactions.statement.table.status')}</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {groups.map((group) => (
          <Fragment key={group.key}>
            <TableRow className="bg-[color:var(--app-surface-muted,#f1f5f9)] hover:bg-[color:var(--app-surface-muted,#f1f5f9)]">
              <TableCell colSpan={columnCount} className="px-3 py-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[color:var(--app-text-muted,#64748b)]">
                  <span className="text-[color:var(--app-text-subtle,#475569)]">{group.label}</span>
                  <GroupCount count={group.items.length} />
                  <GroupTotals totals={group.totals} className="ml-auto" />
                </div>
              </TableCell>
            </TableRow>

            {group.items.map((entry) => {
              const classification = formatClassification(entry);

              return (
                <TableRow
                  key={entry.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpen(entry)}
                  onKeyDown={(event) => openOnActivationKey(event, () => onOpen(entry))}
                  className="cursor-pointer focus-visible:bg-[color:var(--app-surface-muted,#f1f5f9)] focus-visible:outline-none"
                >
                  <TableCell className="pl-1">
                    <SettleToggleButton
                      entry={entry}
                      isToggling={togglingId === entry.id}
                      onToggle={onToggleSettled}
                    />
                  </TableCell>
                  {showDateColumn ? (
                    <TableCell className="whitespace-nowrap text-[color:var(--app-text-muted,#64748b)] tabular-nums">
                      {formatDateOnly(entry.expected_on, locale)}
                    </TableCell>
                  ) : null}
                  <TableCell>
                    <p className="flex items-center gap-1.5 font-medium text-[color:var(--app-text,#0f172a)]">
                      <span>{entry.name}</span>
                      <RecurrenceSign entry={entry} />
                    </p>
                    {entry.credit_card?.name ? (
                      <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
                        {resolve('transactions.statement.credit_card', { name: entry.credit_card.name })}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{entry.account.name}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {classification ?? <span className="text-[color:var(--app-text-muted,#64748b)]">-</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    <TransactionAmount entry={entry} />
                  </TableCell>
                  <TableCell className="pr-1">
                    <TransactionStatusBadge status={entry.status} />
                  </TableCell>
                </TableRow>
              );
            })}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}