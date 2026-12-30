import type { ButtonHTMLAttributes, ChangeEvent, FocusEvent, MouseEvent } from 'react';
import type { BaseInputOptions, BaseInputProps } from '../../types';

/**
 * Evento sintético de "mudou a seleção".
 *
 * O componente não renderiza um `<select>` nativo — a lista é DOM próprio, para
 * que borda, cores e cursor sigam os tokens do tema em vez do chrome do sistema
 * operacional. O evento continua sendo exposto no formato de um
 * `ChangeEvent<HTMLSelectElement>` para que os consumidores não precisem mudar.
 */
export type SelectChangeEvent = ChangeEvent<HTMLSelectElement>;

export type SelectProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size' | 'value' | 'onChange' | 'onBlur' | 'name'> &
  Omit<BaseInputProps, 'onClear' | 'trailingIcon' | 'switchLanguage' | 'clearButtonAriaLabel'> & {
    name: string;
    value?: string;
    options: ReadonlyArray<BaseInputOptions>;
    placeholder?: string;
    /**
     * Marca o campo como obrigatório para leitores de tela.
     *
     * O gatilho é um `<button>`, que não tem validação nativa nem aceita o
     * atributo `required` do HTML — por isso o prop é consumido aqui e vira
     * `aria-required`. A obrigatoriedade em si continua sendo validada pelo
     * formulário que usa o componente.
     */
    required?: boolean;
    /**
     * Mostra um campo de busca no topo da lista aberta. A lista é filtrada pelo
     * rótulo já traduzido, sem diferenciar maiúsculas nem acentos — é o que
     * torna listas longas (anos, contas) alcançáveis sem percorrer tudo.
     */
    searchable?: boolean;
    /** Texto de apoio do campo de busca; vira o nome acessível dele. */
    searchPlaceholder?: string;
    /** Texto exibido quando a busca não encontra nenhuma opção. */
    noResultsText?: string;
    onChange?: (event: SelectChangeEvent) => void;
    onBlur?: (event: FocusEvent<HTMLSelectElement>) => void;
    onValueBlur?: (value: string, name: string, event: SelectChangeEvent) => void;
    onValueChange?: (value: string, name: string, event: SelectChangeEvent) => void;
  };

/** `MouseEvent` é reexportado para o consumidor que tipa handlers da lista. */
export type SelectItemMouseEvent = MouseEvent<HTMLLIElement>;
