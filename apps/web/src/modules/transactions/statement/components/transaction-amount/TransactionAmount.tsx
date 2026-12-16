'use client';
import { Money } from '@fintech/shared';
import { useUI } from '@fintech/ui';

import { cn } from '@/src/shared/temp-class-name';

import { TransactionDirectionMap } from '../../../transaction/enum';

import type { Statement } from '../../schemas';

/** Money always formats through `Money`, with the locale of the UI — never a fixed `pt-BR`. */
export function formatCurrency(value: number, locale: 'en-US' | 'pt-BR' | 'es-UE'): string {
  const result = Money.tryCreate(value, { locale });

  return result.isFailure ? String(value) : result.instance.formatted;
}

export default function TransactionAmount({ entry, className }: { entry: Statement; className?: string }) {
  const { locale } = useUI();
  const isInflow = entry.direction === TransactionDirectionMap.IN;

  return (
    <span
      className={cn([
        'whitespace-nowrap font-medium tabular-nums',
        isInflow ? 'text-[color:var(--app-positive,#059669)]' : 'text-[color:var(--app-negative,#dc2626)]',
        className ?? '',
      ])}
    >
      {isInflow ? '+' : '-'} {formatCurrency(entry.value, locale)}
    </span>
  );
}