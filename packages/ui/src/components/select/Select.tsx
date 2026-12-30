'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { buildInputTheme } from '@fintech/theme';

import { Icon, Text } from '../../primitives';

import type { SelectProps } from './types';
import { useTranslationResolver } from '../../lang';

/**
 * Normaliza rótulo e busca para comparar sem caixa e sem acento: quem digita
 * "marco" precisa achar "Março", e "Dezembro" precisa achar "dez".
 */
function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Seleção de uma opção numa lista, no mesmo molde visual do `Input`.
 *
 * Não usa `<select>` nativo de propósito: o popup do controle nativo é
 * desenhado pelo sistema operacional, e nenhum CSS alcança a borda, o raio, as
 * cores ou o cursor daquela camada — no tema escuro ela aparecia clara e com o
 * ponteiro padrão, sem correção possível por classe. A lista aqui é DOM nosso,
 * então tudo isso segue os tokens `--app-*` como o resto do design system.
 */
const Select = React.forwardRef<HTMLButtonElement, SelectProps>(({
  size = 'md',
  label,
  value,
  onBlur,
  hidden = false,
  variant = 'outline',
  options,
  onChange,
  disabled = false,
  fullWidth = true,
  className,
  isInvalid = false,
  isLoading = false,
  helperText,
  placeholder,
  loadingText,
  onValueBlur,
  errorMessage,
  onValueChange,
  uppercaseLabel = true,
  helperClassName,
  containerClassName,
  inputWrapperClassName,
  name,
  searchable = false,
  searchPlaceholder,
  noResultsText = 'form.no_options',
  required = false,
  ...props
}, ref) => {
  const { resolve } = useTranslationResolver();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const searchId = useId();

  const isDisabled = disabled || isLoading;
  const resolvedPlaceholder = isLoading && loadingText ? loadingText : placeholder;
  const selectedOption = options.find((option) => option.value === value);

  /**
   * O filtro roda sobre o rótulo já traduzido: é o texto que o usuário vê, e
   * buscar no `label` cru da chave i18n não acharia nada.
   */
  const visibleOptions = useMemo(() => {
    if (!searchable || !query.trim()) {
      return options;
    }

    const needle = normalize(query);

    return options.filter((option) => normalize(String(resolve(option.label))).includes(needle));
  }, [options, query, resolve, searchable]);

  // O destaque anda sobre a lista visível; quando o filtro muda, ele volta ao
  // topo para não apontar para um índice que deixou de existir.
  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  const wrapperClassName = useMemo(() => {
    const classNamesList = buildInputTheme({
      size,
      variant,
      isInvalid,
      disabled,
      fullWidth,
      className: inputWrapperClassName,
    })
    return classNamesList.filter(Boolean).join(' ');
  }, [disabled, fullWidth, inputWrapperClassName, isInvalid, size, variant]);

  /** Índice da opção selecionada **na lista visível**: é sobre ela que o destaque anda. */
  const selectedIndex = visibleOptions.findIndex((option) => option.value === value);

  const close = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    setActiveIndex(-1);
    // A busca é da sessão de escolha, não do campo: reabrir sempre começa com a lista inteira.
    setQuery('');

    if (restoreFocus) {
      // Devolve o foco ao gatilho para quem navega por teclado não se perder.
      containerRef.current?.querySelector<HTMLButtonElement>('[data-select-trigger]')?.focus();
    }
  }, []);

  const selectOption = useCallback((option: { value: string; disabled?: boolean }) => {
    if (option.disabled) {
      return;
    }

    onChange?.({ target: { name, value: option.value } } as React.ChangeEvent<HTMLSelectElement>);
    onValueChange?.(option.value, name, {
      target: { name, value: option.value },
    } as unknown as React.ChangeEvent<HTMLSelectElement>);
    close(true);
  }, [close, name, onChange, onValueChange]);

  /**
   * Fecha a lista ao clicar fora. Não chama `onBlur` daqui: o `<button>` perde
   * o foco nesse mesmo clique e o `onBlur` do próprio botão já notifica o
   * consumidor — chamar nos dois lugares disparava o callback duas vezes.
   */
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  const moveActive = useCallback((direction: 1 | -1) => {
    if (visibleOptions.length === 0) {
      return;
    }

    // Atualização funcional: duas setas no mesmo tick (ou o auto-repeat do
    // teclado) leriam o `activeIndex` do render anterior e o destaque ficaria
    // preso na primeira posição.
    setActiveIndex((previous) => {
      // Pula as desabilitadas em vez de parar nelas: parar exigiria uma tecla a
      // mais para atravessar cada opção indisponível.
      let next = previous;
      for (let step = 0; step < visibleOptions.length; step += 1) {
        next = (next + direction + visibleOptions.length) % visibleOptions.length;
        if (!visibleOptions[next]?.disabled) {
          return next;
        }
      }

      return previous;
    });
  }, [visibleOptions]);

  const handleTriggerKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const direction = event.key === 'ArrowDown' ? 1 : -1;

        if (!isOpen) {
          setIsOpen(true);
          // Abrir já destaca uma opção: a atual, ou a ponta correspondente à
          // seta. Sem isso a primeira tecla só abriria a lista.
          setActiveIndex(
            selectedIndex >= 0
              ? selectedIndex
              : direction === 1 ? -1 : visibleOptions.length - 1,
          );
        } else {
          moveActive(direction);
        }
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();

        // Abre destacando o valor atual; com a lista já aberta, confirma o
        // destaque. `activeIndex` só sai de `selectedIndex` ou de `moveActive`,
        // ambos dentro do array — o `if` cobre o tipo, não um caso real.
        if (!isOpen) {
          setIsOpen(true);
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : -1);
          break;
        }

        const option = activeIndex >= 0 ? visibleOptions[activeIndex] : undefined;
        if (option) {
          selectOption(option);
        }
        break;
      }
      case 'Escape':
        if (isOpen) {
          event.preventDefault();
          close(true);
        }
        break;
      case 'Home':
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(0);
        }
        break;
      case 'End':
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(visibleOptions.length - 1);
        }
        break;
      case 'Tab':
        close();
        break;
      default:
        break;
    }
  }, [activeIndex, close, isDisabled, isOpen, moveActive, visibleOptions, selectOption, selectedIndex]);

  /**
   * Com busca, o foco entra direto no campo ao abrir: quem clicou no seletor
   * quer digitar, e obrigar um segundo clique anularia o ganho. O gatilho
   * continua sendo o alvo do `blur` porque o campo fica dentro do container.
   */
  useEffect(() => {
    if (isOpen && searchable) {
      searchRef.current?.focus();
    }
  }, [isOpen, searchable]);

  const handleSearchKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Enter': {
        event.preventDefault();
        const option = activeIndex >= 0 ? visibleOptions[activeIndex] : undefined;
        if (option) {
          selectOption(option);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        close(true);
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(visibleOptions.length - 1);
        break;
      case 'Tab':
        close();
        break;
      default:
        break;
    }
  }, [activeIndex, close, moveActive, selectOption, visibleOptions]);

  const triggerLabel = selectedOption
    ? resolve(selectedOption.label)
    : resolvedPlaceholder ?? '';

  const showPlaceholder = !selectedOption;

  return (
    <div className={`${hidden ? 'hidden' : ''}`}>
      <label className="flex flex-col gap-1.5">
        {label && (
          <Text
            size="xs"
            color={isInvalid ? 'text-[color:var(--app-negative-strong,#991b1b)]' : 'text-[color:var(--app-text-subtle,#475569)]'}
            weight="semibold"
            tracking="wide"
            className={uppercaseLabel ? 'uppercase' : ''}>
            {label}
          </Text>
        )}
        <div className={`${fullWidth && 'w-full'} ${containerClassName}`}>
          <div ref={containerRef} className="relative">
            {/*
              O gatilho é um `<button>`: carrega o mesmo wrapper do `Input`, então
              borda, fundo, raio, foco e o estado desabilitado saem do
              `buildInputTheme` e não podem divergir dos outros campos.
            */}
            <button
              {...props}
              ref={ref}
              type="button"
              name={name}
              data-select-trigger="true"
              disabled={isDisabled}
              role="combobox"
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-invalid={isInvalid || undefined}
              aria-busy={isLoading || undefined}
              aria-required={required || undefined}
              className={`${wrapperClassName} text-left ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${className ?? ''}`}
              onClick={() => {
                // Sem guard de `isDisabled`: o `<button>` já está `disabled`, e
                // um botão desabilitado não dispara `click`.
                setIsOpen((previous) => !previous);
                setActiveIndex(selectedIndex >= 0 ? selectedIndex : -1);
              }}
              onKeyDown={handleTriggerKeyDown}
              onBlur={(event) => {
                // Só propaga o blur quando o foco realmente sai do componente.
                if (containerRef.current?.contains(event.relatedTarget as Node)) {
                  return;
                }
                onBlur?.({ target: { name, value } } as unknown as React.FocusEvent<HTMLSelectElement>);
                onValueBlur?.(value ?? '', name, { target: { name, value } } as unknown as React.ChangeEvent<HTMLSelectElement>);
              }}
            >
              <span
                className={`min-w-0 flex-1 truncate text-sm ${
                  showPlaceholder
                    ? 'text-[color:var(--app-text-muted,#64748b)]'
                    : 'text-[color:var(--app-text,#0f172a)]'
                }`}
              >
                {triggerLabel}
              </span>
              <span
                aria-hidden="true"
                className={`shrink-0 text-[color:var(--app-text-muted,#64748b)] transition-transform ${isOpen ? 'rotate-180' : ''}`}
              >
                <Icon icon="chevron-down" className="size-4" />
              </span>
            </button>

            {isOpen ? (
              <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] p-1 shadow-lg">
                {searchable ? (
                  <div className="p-1">
                    <input
                      ref={searchRef}
                      id={searchId}
                      type="text"
                      role="searchbox"
                      aria-label={searchPlaceholder ?? label ?? name}
                      aria-controls={listboxId}
                      aria-autocomplete="list"
                      placeholder={searchPlaceholder ?? label ?? name}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      className="w-full rounded-lg border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] px-3 py-2 text-sm text-[color:var(--app-text,#0f172a)] outline-none placeholder:text-[color:var(--app-text-muted,#64748b)] focus:border-[color:var(--app-accent-border,#3b82f6)]"
                    />
                  </div>
                ) : null}

                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label={label ?? name}
                  className="max-h-52 overflow-y-auto bg-[color:var(--app-surface,#ffffff)]"
                >
                  {visibleOptions.map((option, index) => {
                    const isSelected = option.value === value;
                    const isActive = index === activeIndex;

                    return (
                      <li
                        key={option.value}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={option.disabled || undefined}
                        onMouseEnter={() => {
                          if (!option.disabled) setActiveIndex(index);
                        }}
                        onMouseDown={(event) => {
                          // `mousedown` em vez de `click`: o botão perde o foco no
                          // mousedown e o `blur` fecharia a lista antes do clique.
                          event.preventDefault();
                          selectOption(option);
                        }}
                        className={[
                          'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition',
                          option.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                          isActive && !option.disabled
                            ? 'bg-[color:var(--app-surface-muted,#f1f5f9)]'
                            : '',
                          isSelected
                            ? 'font-medium text-[color:var(--app-accent,#1d4ed8)]'
                            : 'text-[color:var(--app-text,#0f172a)]',
                        ].filter(Boolean).join(' ')}
                      >
                        <span className="min-w-0 flex-1 truncate">{resolve(option.label)}</span>
                        {isSelected ? (
                          <span aria-hidden="true" className="shrink-0">
                            <Icon icon="check" className="size-4" />
                          </span>
                        ) : null}
                      </li>
                    );
                  })}

                  {visibleOptions.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-[color:var(--app-text-muted,#64748b)]">
                      {resolve(noResultsText)}
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </div>

          {errorMessage ? (
            <p className={ `mt-1 text-xs font-medium text-[color:var(--app-negative-strong,#991b1b)] ${helperClassName}`} role='alert'>
              {resolve(errorMessage)}
            </p>
          ) : null}

          {!errorMessage && helperText ? (
            <p className={ `mt-1 text-xs text-[color:var(--app-text-muted,#64748b)] ${helperClassName}`}>
              {resolve(helperText)}
            </p>
          ) : null}
        </div>
      </label>
    </div>
  )
});

Select.displayName = 'Select';

export default React.memo(Select);
