'use client';
import { useEffect, useState } from 'react';

import { accountBffService } from '@/src/modules/account/services/bff';
import { categoryBffService } from '@/src/modules/category/services/bff';

import type { TCrudList } from '@fintech/shared';

export type DashboardOnboardingStatus = 'loading' | 'ready' | 'unavailable';

export type DashboardOnboarding = {
  status: DashboardOnboardingStatus;
  hasAccounts: boolean;
  hasActiveCategories: boolean;
};

type OnboardingState = DashboardOnboarding;

const INITIAL_STATE: OnboardingState = {
  status: 'loading',
  hasAccounts: false,
  hasActiveCategories: false,
};

/**
 * Página lida para cada cadastro. Não pode ser 1: o critério de categoria é
 * `some(is_active)`, e com uma só categoria na resposta uma primeira categoria
 * inativa faria o guia pedir um passo já concluído. O endpoint não filtra por
 * `is_active`, então a página precisa cobrir o cadastro típico.
 */
const ONBOARDING_PAGE_SIZE = '50';

/** A lista pode vir paginada ou como array cru, dependendo do endpoint. */
function toItems<T>(list: TCrudList<T>): Array<T> {
  return Array.isArray(list) ? list : list.items;
}

/**
 * Se o usuário já tem o cadastro base (uma conta e uma categoria ativa).
 *
 * Alimenta só o guia de primeiros passos, então **nenhuma falha vira mensagem na
 * tela**: o estado vira `unavailable` e o guia simplesmente não aparece. Por isso
 * chama os `bffService` direto, em vez de `useAccounts`/`useCategories`, que
 * disparam alerta de erro.
 *
 * `is_active` não é um filtro aceito pelo endpoint de categorias, então a
 * verificação é feita em memória sobre a página lida.
 */
export default function useDashboardOnboarding(): DashboardOnboarding {
  const [state, setState] = useState<OnboardingState>(INITIAL_STATE);

  useEffect(() => {
    let isCurrent = true;

    // Qualquer desfecho — falha do serviço, exceção ou payload inesperado — vira
    // `unavailable`; só a leitura bem-sucedida deixa o guia aparecer.
    async function load(): Promise<void> {
      const unavailable: OnboardingState = { ...INITIAL_STATE, status: 'unavailable' };

      function fail(): void {
        if (isCurrent) setState(unavailable);
      }

      const [accounts, categories] = await Promise.all([
        accountBffService.fetchList({ limit: ONBOARDING_PAGE_SIZE }),
        categoryBffService.fetchList({ limit: ONBOARDING_PAGE_SIZE }),
      ]);

      if (accounts.isFailure || categories.isFailure) {
        fail();
        return;
      }

      const accountList = accounts.instance;
      const categoryList = categories.instance;

      if (!accountList || !categoryList) {
        fail();
        return;
      }

      if (!isCurrent) return;

      setState({
        status: 'ready',
        hasAccounts: toItems(accountList).length > 0,
        hasActiveCategories: toItems(categoryList).some((category) => category.is_active),
      });
    }

    load().catch(() => {
      if (isCurrent) setState({ ...INITIAL_STATE, status: 'unavailable' });
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  return state;
}
