'use client';
import { Badge, type BadgeProps } from '@fintech/ui';

import { cn } from '@/src/shared/temp-class-name';

import { TransactionStatusLabels, TransactionStatusMap } from '../../../transaction/enum';

import type { TransactionStatusEnum } from '../../../transaction/enum';

/**
 * Só a borda: o `soft` do `Badge` já traz fundo e texto em token para o tom.
 * Repetir `text-*` aqui deixaria duas cores concorrentes no mesmo elemento e,
 * sem `tailwind-merge`, quem vence é a ordem do CSS — não a do `className`.
 */
const STATUS_BADGE_BORDER_CLASSES: Record<TransactionStatusEnum, string> = {
  [TransactionStatusMap.PENDING]: 'border border-[color:var(--app-warning,#b45309)]',
  [TransactionStatusMap.SETTLED]: 'border border-[color:var(--app-positive,#059669)]',
  [TransactionStatusMap.CANCELED]: 'border border-[color:var(--app-border,#e2e8f0)]',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatusEnum, string> = TransactionStatusLabels;

export const TRANSACTION_STATUS_TONE: Record<TransactionStatusEnum, BadgeProps['tone']> = {
  [TransactionStatusMap.PENDING]: 'warning',
  [TransactionStatusMap.SETTLED]: 'success',
  [TransactionStatusMap.CANCELED]: 'danger',
};

export default function TransactionStatusBadge({ status, className }: { status: TransactionStatusEnum; className?: string }) {
  return (
    <Badge variant="soft" tone={ TRANSACTION_STATUS_TONE[status]} className={cn([STATUS_BADGE_BORDER_CLASSES[status], className ?? ''])}>
      {TRANSACTION_STATUS_LABELS[status]}
    </Badge>
  );
}