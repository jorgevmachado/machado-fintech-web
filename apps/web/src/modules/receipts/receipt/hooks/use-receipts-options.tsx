'use client';

import { useEffect, useState } from 'react';

import type { BaseInputOptions } from '@fintech/ui';

import { useAccounts } from '@/src/modules/account';
import { useCreditCards } from '@/src/modules/credit-card';
import { useCategories, type Category, type Subcategory } from '@/src/modules/category';

import type { Account } from '@/src/modules/account/schemas';
import type { CreditCard } from '@/src/modules/credit-card/schemas';

type RequestState<T> = {
  key: string;
  data: T | null;
  error: string | null;
};

export type ReceiptOptions = {
  accountsOptions: Array<BaseInputOptions>;
  creditCardsOptions: Array<BaseInputOptions>;
  subcategoriesOptions: Array<BaseInputOptions>;
};

export type ReceiptState = ReceiptOptions & {
  subcategories: Subcategory[];
};

export type ReceiptOptionsResult = ReceiptState & {
  isLoading: boolean;
  error: string | null;
};

const REQUEST_KEY = 'receipt-options';
const ERROR_KEY = 'receipt-options-error';

const INITIAL_REQUEST_STATE: RequestState<ReceiptState> = { key: '', data: null, error: null };
const EMPTY_STATE: ReceiptState = {
  accountsOptions: [],
  creditCardsOptions: [],
  subcategoriesOptions: [],
  subcategories: [],
};

/** Só subcategorias de categorias ativas, na ordem em que o usuário as organizou. */
function activeSubcategories(categories: Category[]): Subcategory[] {
  return categories
    .filter((category) => category.is_active)
    .flatMap((category) =>
      [...category.subcategories]
        .filter((subcategory) => subcategory.is_active)
        .sort((left, right) => left.order - right.order),
    );
}

function toReceiptsState(
  accounts: Account[],
  creditCards: CreditCard[],
  categories: Category[],
): ReceiptState {
  const subcategories = activeSubcategories(categories);

  return {
    subcategories,
    accountsOptions: accounts
      .filter((account) => account.isActive)
      .map((account) => ({ label: account.name, value: account.id })),
    creditCardsOptions: creditCards
      .filter((creditCard) => creditCard.isActive)
      .map((creditCard) => ({ label: creditCard.name, value: creditCard.id })),
    subcategoriesOptions: subcategories.map((subcategory) => ({
      label: subcategory.name,
      value: subcategory.id,
    })),
  };
}

/**
 * Opções do formulário de recibo: contas ativas, cartões ativos e a árvore de
 * subcategorias ativas. Carrega os três módulos em paralelo e só publica o
 * resultado se a resposta ainda for a atual.
 */
export default function useReceiptsOptions(): ReceiptOptionsResult {
  const [state, setState] = useState<RequestState<ReceiptState>>(INITIAL_REQUEST_STATE);

  const { fetchList: listAccounts, isLoading: accountLoading } = useAccounts();
  const { fetchList: listCreditCards, isLoading: creditCardLoading } = useCreditCards();
  const { fetchList: listCategories, isLoading: categoryLoading } = useCategories();

  useEffect(() => {
    let isCurrent = true;

    Promise.all([listAccounts(), listCreditCards(), listCategories()])
      .then(([accountsResponse, creditCardsResponse, categoriesResponse]) => {
        if (!isCurrent) return;

        setState({
          key: REQUEST_KEY,
          data: toReceiptsState(
            accountsResponse.items,
            creditCardsResponse.items,
            categoriesResponse.items,
          ),
          error: null,
        });
      })
      .catch(() => {
        if (isCurrent) {
          setState({ key: ERROR_KEY, data: null, error: 'receipt.options.error' });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [listAccounts, listCategories, listCreditCards]);

  /**
   * O `key` guarda o estado da última requisição: `REQUEST_KEY` com dados ou
   * `ERROR_KEY` com a chave de i18n. Filtrar o erro por `REQUEST_KEY` o
   * esconderia exatamente no caso de falha — por isso ele vem direto do estado.
   */
  const isCurrentResponse = state.key === REQUEST_KEY;

  return {
    ...(isCurrentResponse && state.data ? state.data : EMPTY_STATE),
    isLoading: accountLoading || creditCardLoading || categoryLoading,
    error: state.error,
  };
}
