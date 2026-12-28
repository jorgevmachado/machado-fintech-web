'use client';
import Link from 'next/link';

import { Icon, useTranslationResolver } from '@fintech/ui';

import { Card } from '@/src/components/card';

export type DashboardOnboardingProps = {
  hasAccounts: boolean;
  hasActiveCategories: boolean;
  hasTransactions: boolean;
};

type OnboardingStep = {
  href: string;
  title: string;
  description: string;
  isDone: boolean;
};

/** Guia de primeiros passos, exibido só enquanto falta algum cadastro base. */
export default function DashboardOnboarding({
  hasAccounts,
  hasActiveCategories,
  hasTransactions,
}: DashboardOnboardingProps) {
  const { resolve } = useTranslationResolver();

  const steps: OnboardingStep[] = [
    {
      href: '/account',
      title: resolve('transactions.dashboard.onboarding.step_account_title'),
      description: resolve('transactions.dashboard.onboarding.step_account_desc'),
      isDone: hasAccounts,
    },
    {
      href: '/category',
      title: resolve('transactions.dashboard.onboarding.step_category_title'),
      description: resolve('transactions.dashboard.onboarding.step_category_desc'),
      isDone: hasActiveCategories,
    },
    {
      href: '/transaction',
      title: resolve('transactions.dashboard.onboarding.step_transaction_title'),
      description: resolve('transactions.dashboard.onboarding.step_transaction_desc'),
      isDone: hasTransactions,
    },
  ];

  const doneCount = steps.filter((step) => step.isDone).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[color:var(--app-text-strong,#020617)]">
              {resolve('transactions.dashboard.onboarding.title')}
            </h3>
            <p className="text-xs text-[color:var(--app-text-muted,#64748b)]">
              {resolve('transactions.dashboard.onboarding.subtitle')}
            </p>
          </div>
          <span className="rounded-full border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] px-3 py-1 text-xs font-medium tabular-nums text-[color:var(--app-text-subtle,#475569)]">
            {resolve('transactions.dashboard.onboarding.progress', {
              done: doneCount,
              total: steps.length,
            })}
          </span>
        </div>

        <ol className="grid gap-2 sm:grid-cols-3">
          {steps.map((step) => {
            const content = (
              <>
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                    step.isDone
                      ? 'border-[color:var(--app-positive,#059669)] text-[color:var(--app-positive,#059669)]'
                      : 'border-[color:var(--app-border,#e2e8f0)] text-[color:var(--app-text-muted,#64748b)]'
                  }`}
                >
                  {step.isDone ? <Icon icon="check" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-[color:var(--app-text,#0f172a)]">
                    {step.title}
                  </span>
                  <span className="block text-xs text-[color:var(--app-text-muted,#64748b)]">
                    {step.description}
                  </span>
                </span>
              </>
            );

            return (
              <li key={step.href}>
                {step.isDone ? (
                  <span className="flex h-full items-center gap-3 rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface-muted,#f1f5f9)] p-3">
                    {content}
                    <span className="sr-only">({resolve('transactions.dashboard.onboarding.done')})</span>
                  </span>
                ) : (
                  <Link
                    href={step.href}
                    className="group flex h-full items-center gap-3 rounded-xl border border-[color:var(--app-border,#e2e8f0)] p-3 transition-colors hover:border-[color:var(--app-accent-border,#3b82f6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--app-accent-border,#3b82f6)]"
                  >
                    {content}
                    <span
                      className="inline-flex shrink-0 text-[color:var(--app-text-muted,#64748b)] transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    >
                      <Icon icon="arrow-right" className="size-4" />
                    </span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
