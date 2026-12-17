'use client';

import { useEffect, useMemo, useState } from 'react';

import { useInstitutions } from '@/src/modules/institution';

/**
 * Opção do autocomplete de instituição financeira da conta. O `value` é o
 * `name` da instituição — a conta guarda a string do nome, não o id.
 */
export type AccountInstitutionOption = {
  key: string;
  value: string;
  label: string;
};

export type AccountInstitutionOptionsResult = {
  options: AccountInstitutionOption[];
  isLoading: boolean;
};

/**
 * A API limita cada página a 100 itens (`max_limit`), então uma única
 * requisição deixaria de fora toda instituição depois da centésima — e a
 * validação do form passaria a bloquear uma conta que use uma delas.
 */
const OPTIONS_PAGE_SIZE = 100;

/** Teto de segurança: evita loop infinito se o backend ignorar `page`. */
const MAX_PAGES = 20;

/**
 * Busca todas as páginas e concatena os itens. Para quando uma página vem
 * vazia, quando o total já foi alcançado ou no teto de `MAX_PAGES`.
 */
async function fetchAllPages(
  listInstitutions: (params: { page: string; limit: string }) => Promise<{
    items: ReadonlyArray<{ name: string }>;
    meta?: { total_pages?: number; current_page?: number };
  }>,
): Promise<ReadonlyArray<{ name: string }>> {
  const collected: Array<{ name: string }> = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response = await listInstitutions({
      page: String(page),
      limit: String(OPTIONS_PAGE_SIZE),
    });

    collected.push(...response.items);

    const totalPages = response.meta?.total_pages;
    const isLastPage = totalPages !== undefined
      ? page >= totalPages
      : response.items.length < OPTIONS_PAGE_SIZE;

    if (response.items.length === 0 || isLastPage) {
      break;
    }
  }

  return collected;
}

/**
 * `institutions` tem nomes repetidos (a mesma instituição aparece mais de uma
 * vez). Como o que se salva é o nome, duas linhas com o mesmo nome são
 * indistinguíveis para o usuário e colidiriam na `key` da lista — por isso a
 * deduplicação é pelo nome, não pelo id.
 */
export function toAccountInstitutionOptions(
  institutions: ReadonlyArray<{ name: string }>,
): AccountInstitutionOption[] {
  const names = new Set(
    institutions
      .map((institution) => institution.name.trim())
      .filter((name) => name.length > 0),
  );

  return [...names]
    .sort((left, right) => left.localeCompare(right))
    .map((name) => ({ key: name, value: name, label: name }));
}

/**
 * Remove acentos e caixa para a busca: o nome é "Itaú Unibanco", mas ninguém
 * digita o acento no dia a dia — sem isso "itau" não encontra nada.
 */
function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Predicado de filtro do autocomplete. O default do componente compara
 * `includes` sobre o texto cru, então uma instituição acentuada ficaria
 * invisível para quem digita sem acento.
 */
export function filterAccountInstitutionOptions(
  option: { key?: string; label?: string; value: string; description?: string },
  normalizedQuery: string,
): boolean {
  const searchValue = normalizeForSearch(
    [option.label ?? option.value, option.description ?? ''].join(' '),
  );

  return searchValue.includes(normalizeForSearch(normalizedQuery));
}

export default function useAccountInstitutionOptions(): AccountInstitutionOptionsResult {
  const [names, setNames] = useState<ReadonlyArray<{ name: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { fetchList: listInstitutions } = useInstitutions();

  useEffect(() => {
    let isCurrent = true;

    fetchAllPages(listInstitutions)
      .then((items) => {
        if (isCurrent) {
          setNames(items);
        }
      })
      .catch(() => {
        // A lista vazia é um estado válido: sem instituições o campo continua
        // aceitando apenas o valor vazio, e a validação do form barra o resto.
        if (isCurrent) {
          setNames([]);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [listInstitutions]);

  const options = useMemo(() => toAccountInstitutionOptions(names), [names]);

  return { options, isLoading };
}
