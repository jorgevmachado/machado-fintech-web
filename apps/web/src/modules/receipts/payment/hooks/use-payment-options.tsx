'use client';

import { useEffect, useState } from 'react';

import { usePayers } from '@/src/modules/payer';
import { useInstitutions } from '@/src/modules/institution';
import { useCategories, type Category } from '@/src/modules/category';

/**
 * Uma opção de filtro. Os endpoints de pagamento são assimétricos: a lista filtra
 * por **nome** (`payer`, `subcategory`, `source_institution`) e o dashboard por
 * **UUID** (`payer_id`, `subcategory_id`; `institution` continua sendo nome).
 * Carregar os dois mantém uma escolha só utilizável nas duas requisições.
 */
export type PaymentFilterOption = {
  /** O UUID — valor enviado ao dashboard. */
  value: string;
  /** O nome — valor enviado à lista. */
  name: string;
  /** O que o usuário lê. */
  label: string;
};

export type PaymentOptions = {
  payers: Array<PaymentFilterOption>;
  subcategories: Array<PaymentFilterOption>;
  institutions: Array<PaymentFilterOption>;
};

export type PaymentOptionsResult = PaymentOptions & {
  isLoading: boolean;
  error: string | null;
};

const OPTIONS_PAGE_SIZE = 100;

const EMPTY_OPTIONS: PaymentOptions = { payers: [], subcategories: [], institutions: [] };

/** "Categoria › Subcategoria": o filtro mostra o caminho, não só o nome. */
function toSubcategoryOptions(categories: Array<Category>): Array<PaymentFilterOption> {
  return categories
    .filter((category) => category.is_active)
    .flatMap((category) =>
      [...category.subcategories]
        .filter((subcategory) => subcategory.is_active)
        .sort((left, right) => left.order - right.order)
        .map((subcategory) => ({
          value: subcategory.id,
          name: subcategory.name,
          label: `${category.name} › ${subcategory.name}`,
        })),
    );
}

export default function usePaymentOptions(): PaymentOptionsResult {
  const [options, setOptions] = useState<PaymentOptions>(EMPTY_OPTIONS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { fetchList: listPayers } = usePayers();
  const { fetchList: listInstitutions } = useInstitutions();
  const { fetchList: listCategories } = useCategories();

  useEffect(() => {
    let isCurrent = true;
    const params = { page: '1', limit: OPTIONS_PAGE_SIZE.toString() };

    Promise.all([listPayers(params), listInstitutions(params), listCategories(params)])
      .then(([payersResponse, institutionsResponse, categoriesResponse]) => {
        if (!isCurrent) return;

        setOptions({
          payers: payersResponse.items.map((payer) => ({
            value: payer.id,
            name: payer.name,
            label: payer.name,
          })),
          institutions: institutionsResponse.items.map((institution) => ({
            value: institution.id,
            name: institution.name,
            label: institution.name,
          })),
          subcategories: toSubcategoryOptions(categoriesResponse.items),
        });
        setError(null);
      })
      .catch(() => {
        if (isCurrent) setError('receipt.payment.filters.error');
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [listPayers, listInstitutions, listCategories]);

  return { ...options, isLoading, error };
}
