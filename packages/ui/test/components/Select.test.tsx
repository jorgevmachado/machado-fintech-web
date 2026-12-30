import React from 'react';

import { fireEvent, render, screen, within } from '@testing-library/react';

jest.mock('../../src/primitives', () => ({
  Text: ({
    children,
    className,
    color,
  }: {
    children: React.ReactNode;
    className?: string;
    color?: string;
  }) => (
    <span className={`${color ?? ''} ${className ?? ''}`.trim()}>
      {children}
    </span>
  ),
  // O `Select` desenha o próprio chevron; sem este stub o mock substitui o
  // módulo inteiro e o `Icon` chega como `undefined` ao render.
  Icon: ({ icon, className }: { icon: string; className?: string }) => (
    <span data-testid={`icon-${icon}`} className={className} />
  ),
}));

import { Select } from '../../src';

const options = [
  {
    value: 'pikachu',
    label: 'Pikachu',
  },
  {
    value: 'charizard',
    label: 'Charizard',
  },
  {
    value: 'bulbasaur',
    label: 'Bulbasaur',
  },
];

/** Abre a lista: as opções só existem no DOM com o combobox expandido. */
function openList() {
  fireEvent.click(screen.getByRole('combobox'));
}

describe('<Select />', () => {
  it('renders the label and the selected option on the trigger', () => {
    render(
      <Select
        name="pokemon"
        label="Pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Pokemon')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('Pikachu');
  });

  it('opens the list with every option', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.queryAllByRole('option')).toHaveLength(0);

    openList();

    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'Pikachu' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Charizard' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Bulbasaur' })).toBeInTheDocument();
  });

  it('marks the selected option in the list', () => {
    render(
      <Select
        name="pokemon"
        value="charizard"
        options={options}
        onChange={jest.fn()}
      />,
    );

    openList();

    expect(screen.getByRole('option', { name: 'Charizard' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Pikachu' })).toHaveAttribute('aria-selected', 'false');
  });

  it('uses the surface token for the trigger and the list, so both follow the theme', () => {
    // A lista é DOM próprio justamente para não depender do chrome do sistema
    // operacional, que ignorava os tokens no tema escuro.
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    const surface = 'bg-[color:var(--app-surface,#ffffff)]';
    expect(screen.getByRole('combobox')).toHaveClass(surface);

    openList();
    expect(screen.getByRole('listbox')).toHaveClass(surface);
  });

  it('shows the pointer cursor on the trigger and on every enabled option', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveClass('cursor-pointer');

    openList();

    for (const option of screen.getAllByRole('option')) {
      expect(option).toHaveClass('cursor-pointer');
    }
  });

  it('shows the not-allowed cursor when the select is disabled', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        disabled
        onChange={jest.fn()}
      />,
    );

    const select = screen.getByRole('combobox');

    expect(select).toHaveClass('cursor-not-allowed');
    expect(select).not.toHaveClass('cursor-pointer');
  });

  it('renders the placeholder on the trigger when nothing is selected', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        placeholder="Select a pokemon"
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveTextContent('Select a pokemon');
  });

  it('uses loading text as placeholder when loading', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        placeholder="Select a pokemon"
        isLoading
        loadingText="Loading pokemons..."
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveTextContent('Loading pokemons...');
  });

  it('renders placeholder when loading without loading text', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        placeholder="Select a pokemon"
        isLoading
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveTextContent('Select a pokemon');
  });

  it('does not render a placeholder when it is not provided', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    openList();

    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('calls onChange and onValueChange when an option is picked', () => {
    const onChange = jest.fn();
    const onValueChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
        onValueChange={onValueChange}
      />,
    );

    openList();
    // `mousedown` fecha a lista antes do `click` do gatilho.
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Charizard' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(
      'charizard',
      'pokemon',
      expect.any(Object),
    );
  });

  it('closes the list after picking an option', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    openList();
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Pikachu' }));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not select a disabled option', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={[...options, { value: 'mewtwo', label: 'Mewtwo', disabled: true }]}
        onChange={onChange}
      />,
    );

    openList();
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Mewtwo' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('marks a disabled option and gives it the not-allowed cursor', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={[...options, { value: 'mewtwo', label: 'Mewtwo', disabled: true }]}
        onChange={jest.fn()}
      />,
    );

    openList();

    const disabled = screen.getByRole('option', { name: 'Mewtwo' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveClass('cursor-not-allowed');
  });

  it('calls onBlur and onValueBlur when the trigger loses focus', () => {
    const onBlur = jest.fn();
    const onValueBlur = jest.fn();

    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onBlur={onBlur}
        onValueBlur={onValueBlur}
      />,
    );

    fireEvent.blur(screen.getByRole('combobox'));

    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onValueBlur).toHaveBeenCalledWith(
      'pikachu',
      'pokemon',
      expect.any(Object),
    );
  });

  it('does not throw when callbacks are not provided', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
      />,
    );

    expect(() => {
      openList();
      fireEvent.mouseDown(screen.getByRole('option', { name: 'Pikachu' }));
    }).not.toThrow();

    expect(() => {
      fireEvent.blur(screen.getByRole('combobox'));
    }).not.toThrow();
  });

  it('disables the trigger when disabled', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        disabled
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('disables the trigger while loading and sets aria-busy', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        isLoading
        onChange={jest.fn()}
      />,
    );

    const select = screen.getByRole('combobox');

    expect(select).toBeDisabled();
    expect(select).toHaveAttribute('aria-busy', 'true');
  });

  it('does not set aria-busy when not loading', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-busy');
  });

  it('sets aria-invalid when invalid', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        isInvalid
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('sets aria-required when the field is required', () => {
    // O gatilho é um `<button>`: não existe `required` nativo nele, então a
    // obrigatoriedade só chega ao leitor de tela por `aria-required`.
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        required
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-required',
      'true',
    );
  });

  it('does not set aria-required when the field is optional', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-required');
  });

  it('does not leak the required prop as an invalid DOM attribute', () => {
    // `required` num `<button>` não é válido no HTML; se vazar pelo spread,
    // o React passa o atributo adiante e o TypeScript acusa no consumidor.
    const { container } = render(
      <Select
        name="pokemon"
        value=""
        options={options}
        required
        onChange={jest.fn()}
      />,
    );

    expect(container.querySelector('[required]')).not.toBeInTheDocument();
  });

  it('does not set aria-invalid when valid', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-invalid');
  });

  it('renders error message when provided', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        errorMessage="Pick a pokemon"
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Pick a pokemon');
  });

  it('renders helper text when there is no error', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        helperText="Choose wisely"
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Choose wisely')).toBeInTheDocument();
  });

  it('hides the helper text when an error takes its place', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        helperText="Choose wisely"
        errorMessage="Pick a pokemon"
        onChange={jest.fn()}
      />,
    );

    expect(screen.queryByText('Choose wisely')).not.toBeInTheDocument();
  });

  it('hides the whole field when hidden', () => {
    const { container } = render(
      <Select
        name="pokemon"
        value=""
        options={options}
        hidden
        onChange={jest.fn()}
      />,
    );

    expect(container.firstElementChild).toHaveClass('hidden');
  });

  it('opens the list with the keyboard and picks the active option with Enter', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // Primeira seta abre; as seguintes movem o destaque até Charizard.
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the list on Escape without selecting', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();
    fireEvent.keyDown(trigger, { key: 'Escape' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes the list when the pointer goes down outside the component', () => {
    const onBlur = jest.fn();

    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
        onBlur={onBlur}
      />,
    );

    openList();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('reports the blur only once when the field is left', () => {
    // O fechamento por clique fora e o `blur` do botão acontecem no mesmo
    // gesto; notificar nos dois pontos disparava o callback duas vezes.
    const onBlur = jest.fn();

    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
        onBlur={onBlur}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();
    fireEvent.mouseDown(document.body);
    fireEvent.blur(trigger);

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('does not close the list when the pointer goes down inside it', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    openList();
    fireEvent.mouseDown(screen.getByRole('listbox'));

    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('toggles the list closed when the trigger is clicked twice', () => {
    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
      />,
    );

    openList();
    openList();

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('highlights the option under the pointer without selecting it', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    openList();
    fireEvent.mouseEnter(screen.getByRole('option', { name: 'Bulbasaur' }));

    expect(screen.getByRole('option', { name: 'Bulbasaur' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores the pointer on a disabled option, so it never becomes the active one', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={[...options, { value: 'mewtwo', label: 'Mewtwo', disabled: true }]}
        onChange={jest.fn()}
      />,
    );

    openList();
    fireEvent.mouseEnter(screen.getByRole('option', { name: 'Mewtwo' }));

    expect(screen.getByRole('option', { name: 'Mewtwo' })).not.toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('walks backwards with ArrowUp from the last option and wraps to the first', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');

    // Abrir com ArrowUp já destaca a última opção.
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: 'Bulbasaur' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );

    // Subir percorre a lista para trás e, na ponta, dá a volta.
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: 'Charizard' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );

    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: 'Bulbasaur' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('jumps to the first and last option with Home and End', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();

    fireEvent.keyDown(trigger, { key: 'End' });
    expect(screen.getByRole('option', { name: 'Bulbasaur' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );

    fireEvent.keyDown(trigger, { key: 'Home' });
    expect(screen.getByRole('option', { name: 'Pikachu' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('skips disabled options when moving with the keyboard', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B', disabled: true },
          { value: 'c', label: 'C' },
        ]}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    // `B` está desabilitado: o destaque pula direto para `C`.
    expect(screen.getByRole('option', { name: 'C' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
    expect(screen.getByRole('option', { name: 'B' })).not.toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('opens the list with Space and Enter, without selecting on the opening press', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');

    fireEvent.keyDown(trigger, { key: ' ' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes the list on Tab so focus can leave the field', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();
    fireEvent.keyDown(trigger, { key: 'Tab' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('selects the highlighted option with Enter and with Space', () => {
    for (const key of ['Enter', ' ']) {
      const onChange = jest.fn();

      const { unmount } = render(
        <Select
          name="pokemon"
          value=""
          options={options}
          onChange={onChange}
        />,
      );

      const trigger = screen.getByRole('combobox');
      // Abre já destacando a primeira opção, e a tecla seleciona o destaque.
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fireEvent.keyDown(trigger, { key });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

      unmount();
    }
  });

  it('opens on ArrowDown and ArrowUp from a field that already has a value', () => {
    render(
      <Select
        name="pokemon"
        value="charizard"
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');

    // Com valor selecionado, abrir posiciona o destaque no item atual em vez
    // do início da lista.
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Charizard' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );

    fireEvent.keyDown(trigger, { key: 'Escape' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: 'Charizard' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('keeps the label lowercase and the error colour when asked to', () => {
    render(
      <Select
        name="pokemon"
        value=""
        label="Pokemon"
        options={options}
        uppercaseLabel={false}
        isInvalid
        onChange={jest.fn()}
      />,
    );

    const label = screen.getByText('Pokemon');
    expect(label).not.toHaveClass('uppercase');
    expect(label).toHaveClass('text-[color:var(--app-negative-strong,#991b1b)]');
  });

  it('falls back to an empty value when blurring a field with no selection', () => {
    const onValueBlur = jest.fn();

    render(
      <Select
        name="pokemon"
        value={undefined}
        options={options}
        onValueBlur={onValueBlur}
      />,
    );

    fireEvent.blur(screen.getByRole('combobox'));

    expect(onValueBlur).toHaveBeenCalledWith('', 'pokemon', expect.any(Object));
  });

  it('keeps the highlight put when every option is disabled', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={[
          { value: 'a', label: 'A', disabled: true },
          { value: 'b', label: 'B', disabled: true },
        ]}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    // Nenhuma opção pode receber destaque, então nada muda.
    for (const option of screen.getAllByRole('option')) {
      expect(option).not.toHaveClass('bg-[color:var(--app-surface-muted,#f1f5f9)]');
    }
  });

  it('ignores unrelated keys without opening the list', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'a' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores Escape, Home and End while the list is closed', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');

    for (const key of ['Escape', 'Home', 'End']) {
      fireEvent.keyDown(trigger, { key });
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    }
  });

  it('selects the highlighted option when Enter is pressed with the list open', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');
    // Abre com o valor atual destacado e seleciona esse mesmo item.
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not select on Enter when the list is open with nothing highlighted', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={[]}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('combobox');
    // Sem opções não há destaque possível; o Enter com a lista aberta não seleciona.
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens on Enter highlighting the current value', () => {
    render(
      <Select
        name="pokemon"
        value="charizard"
        options={options}
        onChange={jest.fn()}
      />,
    );

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });

    expect(screen.getByRole('option', { name: 'Charizard' })).toHaveClass(
      'bg-[color:var(--app-surface-muted,#f1f5f9)]',
    );
  });

  it('opens on Enter without selecting when nothing is highlighted yet', () => {
    const onChange = jest.fn();

    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={onChange}
      />,
    );

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores the keyboard while disabled', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        disabled
        onChange={jest.fn()}
      />,
    );

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not open the list when the trigger is clicked while disabled', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        disabled
        onChange={jest.fn()}
      />,
    );

    openList();

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps the highlight still when there is nothing to move through', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={[]}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('keeps focus inside the component without emitting blur', () => {
    const onBlur = jest.fn();

    render(
      <Select
        name="pokemon"
        value="pikachu"
        options={options}
        onChange={jest.fn()}
        onBlur={onBlur}
      />,
    );

    const trigger = screen.getByRole('combobox');
    openList();

    // Foco indo do gatilho para a lista continua "dentro" do componente.
    fireEvent.blur(trigger, { relatedTarget: screen.getByRole('listbox') });

    expect(onBlur).not.toHaveBeenCalled();
  });

  it('keeps aria-expanded in sync with the open state', () => {
    render(
      <Select
        name="pokemon"
        value=""
        options={options}
        onChange={jest.fn()}
      />,
    );

    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    openList();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  describe('searchable', () => {
    const months = [
      { value: '1', label: 'Janeiro' },
      { value: '3', label: 'Março' },
      { value: '12', label: 'Dezembro' },
    ];

    function renderSearchable(onChange = jest.fn()) {
      render(
        <Select
          name="month"
          label="Mês"
          value="1"
          options={months}
          searchable
          searchPlaceholder="Buscar mês"
          onChange={onChange}
        />,
      );

      return { onChange, search: () => screen.getByRole('searchbox') };
    }

    it('does not render a search field when the select is not searchable', () => {
      render(
        <Select
          name="pokemon"
          value="pikachu"
          options={options}
          onChange={jest.fn()}
        />,
      );

      openList();

      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
      expect(screen.getAllByRole('option')).toHaveLength(options.length);
    });

    it('renders the search field with its accessible name when opened', () => {
      renderSearchable();

      openList();

      expect(screen.getByRole('searchbox', { name: 'Buscar mês' })).toBeInTheDocument();
    });

    it('moves the focus straight into the search field when it opens', () => {
      renderSearchable();

      openList();

      expect(screen.getByRole('searchbox')).toHaveFocus();
    });

    it('filters the list by the typed text', () => {
      renderSearchable();

      openList();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mar' } });

      expect(screen.getAllByRole('option')).toHaveLength(1);
      expect(screen.getByRole('option', { name: 'Março' })).toBeInTheDocument();
    });

    it('ignores the case and the accents of the typed text', () => {
      renderSearchable();

      openList();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'MARCO' } });

      expect(screen.getByRole('option', { name: 'Março' })).toBeInTheDocument();
    });

    it('shows the no-results text when nothing matches', () => {
      renderSearchable();

      openList();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xyz' } });

      expect(screen.queryAllByRole('option')).toHaveLength(0);
      expect(screen.getByText('form.no_options')).toBeInTheDocument();
    });

    it('selects the highlighted option of the filtered list with Enter', () => {
      const { onChange } = renderSearchable();

      openList();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dez' } });
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Enter' });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0]?.[0]).toMatchObject({ target: { name: 'month', value: '12' } });
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    it('moves the highlight backwards with ArrowUp in the search field', () => {
      renderSearchable();

      openList();
      const search = screen.getByRole('searchbox');
      const highlighted = 'bg-[color:var(--app-surface-muted,#f1f5f9)]';

      // Duas descidas até Dezembro, uma subida de volta para Março.
      fireEvent.keyDown(search, { key: 'ArrowDown' });
      fireEvent.keyDown(search, { key: 'ArrowDown' });
      expect(screen.getByRole('option', { name: 'Dezembro' })).toHaveClass(highlighted);

      fireEvent.keyDown(search, { key: 'ArrowUp' });
      expect(screen.getByRole('option', { name: 'Março' })).toHaveClass(highlighted);
    });

    it('does not select on Enter in the search field with nothing highlighted', () => {
      // Sem valor selecionado, abrir não destaca ninguém: o Enter na busca
      // não tem o que confirmar e a lista continua aberta.
      const onChange = jest.fn();

      render(
        <Select
          name="month"
          value=""
          options={months}
          searchable
          onChange={onChange}
        />,
      );

      openList();
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Enter' });

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('falls back to the label as the search field name when no placeholder is given', () => {
      render(
        <Select
          name="month"
          label="Mês"
          value="1"
          options={months}
          searchable
          onChange={jest.fn()}
        />,
      );

      openList();

      expect(screen.getByRole('searchbox', { name: 'Mês' })).toBeInTheDocument();
    });

    it('falls back to the field name when neither placeholder nor label is given', () => {
      render(
        <Select
          name="month"
          value="1"
          options={months}
          searchable
          onChange={jest.fn()}
        />,
      );

      openList();

      expect(screen.getByRole('searchbox', { name: 'month' })).toBeInTheDocument();
    });

    it('closes the list on Escape typed in the search field', () => {
      const { onChange } = renderSearchable();

      openList();
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('jumps to the first and last option with Home and End while searching', () => {
      renderSearchable();

      openList();
      const search = screen.getByRole('searchbox');
      const highlighted = 'bg-[color:var(--app-surface-muted,#f1f5f9)]';

      // O destaque anda sobre a lista filtrada, não sobre a lista completa.
      fireEvent.change(search, { target: { value: 'o' } });
      fireEvent.keyDown(search, { key: 'End' });
      expect(screen.getByRole('option', { name: 'Dezembro' })).toHaveClass(highlighted);

      fireEvent.keyDown(search, { key: 'Home' });
      expect(screen.getByRole('option', { name: 'Janeiro' })).toHaveClass(highlighted);
    });

    it('closes the list on Tab typed in the search field without selecting', () => {
      const { onChange } = renderSearchable();

      openList();
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Tab' });

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('ignores unrelated keys typed in the search field', () => {
      const { onChange } = renderSearchable();

      openList();
      const search = screen.getByRole('searchbox');
      fireEvent.keyDown(search, { key: 'a' });

      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(screen.getAllByRole('option')).toHaveLength(months.length);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('starts from the full list again after reopening', () => {
      renderSearchable();

      openList();
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dez' } });
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });

      openList();

      expect(screen.getByRole('searchbox')).toHaveValue('');
      expect(screen.getAllByRole('option')).toHaveLength(months.length);
    });

    it('keeps the focus inside the component when it moves from the trigger to the search field', () => {
      const onBlur = jest.fn();

      render(
        <Select
          name="month"
          label="Mês"
          value="1"
          options={months}
          searchable
          onChange={jest.fn()}
          onBlur={onBlur}
        />,
      );

      const trigger = screen.getByRole('combobox');
      openList();

      // O gatilho perde o foco para o campo de busca no mesmo componente.
      fireEvent.blur(trigger, { relatedTarget: screen.getByRole('searchbox') });

      expect(onBlur).not.toHaveBeenCalled();
    });
  });
});
