'use client';
import Link from 'next/link';

import { Icon, useTranslationResolver } from '@fintech/ui';

import { Card } from '@/src/components/card';

type Shortcut = {
  href: string;
  icon: string;
  title: string;
  description: string;
};

/**
 * Destinos alinhados com o menu da aplicação. Os ícones seguem o menu onde ele
 * já tem entrada (`/receipt` usa `receipt`, `/transaction` usa `money`); para
 * `/category`, que não está no menu, vale o ícone do próprio módulo.
 */
const SHORTCUTS: Shortcut[] = [
  {
    href: '/transaction',
    icon: 'money',
    title: 'transactions.dashboard.shortcuts.statement',
    description: 'transactions.dashboard.shortcuts.statement_desc',
  },
  {
    href: '/category',
    icon: 'category',
    title: 'transactions.dashboard.shortcuts.category',
    description: 'transactions.dashboard.shortcuts.category_desc',
  },
  {
    href: '/credit-card',
    icon: 'credit-card',
    title: 'transactions.dashboard.shortcuts.card',
    description: 'transactions.dashboard.shortcuts.card_desc',
  },
  {
    href: '/receipt',
    icon: 'receipt',
    title: 'transactions.dashboard.shortcuts.receipt',
    description: 'transactions.dashboard.shortcuts.receipt_desc',
  },
];

export default function DashboardShortcuts() {
  const { resolve } = useTranslationResolver();

  return (
    <Card className="p-5">
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-[color:var(--app-text-strong,#020617)]">
          {resolve('transactions.dashboard.shortcuts.title')}
        </h3>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {SHORTCUTS.map((shortcut) => (
            <Link
              key={shortcut.href}
              href={shortcut.href}
              className="group flex items-center gap-3 rounded-xl border border-[color:var(--app-border,#e2e8f0)] p-3 transition-colors hover:border-[color:var(--app-accent-border,#3b82f6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent-border,#3b82f6)]"
            >
              <span
                className="rounded-lg border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] p-2 text-[color:var(--app-text-muted,#64748b)] [&_svg]:size-4"
                aria-hidden="true"
              >
                <Icon icon={shortcut.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[color:var(--app-text,#0f172a)]">
                  {resolve(shortcut.title)}
                </span>
                <span className="block truncate text-xs text-[color:var(--app-text-muted,#64748b)]">
                  {resolve(shortcut.description)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}
