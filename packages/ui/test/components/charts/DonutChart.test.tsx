import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DonutChart } from '../../../src';

import type { DonutChartDatum } from '../../../src';

jest.mock('recharts', () => {
  return {
    Pie: ({
      children,
      data,
      onMouseEnter,
      onMouseLeave,
      innerRadius,
      outerRadius,
    }: {
      children: React.ReactNode;
      data: Array<{ id: string }>;
      onMouseEnter: (datum: unknown, index: number) => void;
      onMouseLeave: () => void;
      innerRadius: string;
      outerRadius: string;
    }) => (
      <>
        {/*
         * Alvos não-focáveis, FORA do `div` do pie: `mouseOver` borbulha, e se
         * estivessem dentro do `div` o `onMouseEnter` dele reativaria a fatia 0
         * logo depois. Ficam fora também da ordem do tab, que é o que os testes
         * de foco na legenda verificam.
         */}
        <span data-testid="pie-enter" onMouseOver={() => onMouseEnter(data[0], 0)} />
        <span data-testid="pie-enter-invalid" onMouseOver={() => onMouseEnter(undefined, 99)} />
        <span data-testid="pie-leave" onMouseOut={onMouseLeave} />
        <div
          data-testid="pie"
          data-count={data.length}
          data-inner-radius={innerRadius}
          data-outer-radius={outerRadius}
          onMouseEnter={() => onMouseEnter(data[0], 0)}
          onMouseLeave={onMouseLeave}
        >
          {children}
        </div>
      </>
    ),
    PieChart: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="pie-chart">{children}</div>
    ),
    Cell: ({ fill, opacity }: { fill: string; opacity: number }) => (
      <span data-testid="cell" data-fill={fill} data-opacity={String(opacity)} />
    ),
    ResponsiveContainer: ({
      children,
      width,
      height,
    }: {
      children: React.ReactNode;
      width: string;
      height: string;
    }) => (
      <div data-testid="responsive-container" data-width={width} data-height={height}>
        {children}
      </div>
    ),
  };
});

const data: Array<DonutChartDatum> = [
  { id: 'mercado', label: 'Mercado', value: 300 },
  { id: 'transporte', label: 'Transporte', value: 100 },
  { id: 'outras', label: 'Outras', value: 600, muted: true },
];

function formatMoney(value: number): string {
  return `R$ ${value}`;
}

function renderChart(overrides: Partial<React.ComponentProps<typeof DonutChart>> = {}) {
  return render(
    <DonutChart
      data={data}
      ariaLabel="Saídas por categoria"
      centerLabel="Total"
      valueFormatter={formatMoney}
      {...overrides}
    />,
  );
}

/** O centro repete os números da legenda, então as asserções do centro precisam de escopo. */
function center(): HTMLElement {
  return document.querySelector('[aria-live="polite"]') as HTMLElement;
}

describe('<DonutChart />', () => {
  it('shows the empty text and no legend when there is no data', () => {
    renderChart({ data: [], emptyText: 'Nenhuma saída neste mês' });

    expect(screen.getByText('Nenhuma saída neste mês')).toBeInTheDocument();
    expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('names every slice in the legend with value and percentage', () => {
    renderChart();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);

    expect(within(items[0] as HTMLElement).getByText('Mercado')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText('Transporte')).toBeInTheDocument();
    expect(within(items[2] as HTMLElement).getByText('Outras')).toBeInTheDocument();

    expect(within(items[0] as HTMLElement).getByText('R$ 300')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText('30%')).toBeInTheDocument();
  });

  it('paints slices from the shared palette and the muted slice with the neutral color', () => {
    renderChart();

    const cells = screen.getAllByTestId('cell');
    expect(cells[0]).toHaveAttribute('data-fill', '#2563eb');
    expect(cells[1]).toHaveAttribute('data-fill', '#16a34a');
    expect(cells[2]).toHaveAttribute('data-fill', '#64748b');
  });

  it('shows the total in the center while nothing is active', () => {
    renderChart();

    expect(within(center()).getByText('Total')).toBeInTheDocument();
    expect(within(center()).getByText('R$ 1000')).toBeInTheDocument();
  });

  it('dims the slices that are not active', async () => {
    const user = userEvent.setup();
    renderChart();

    await user.hover(screen.getByText('Transporte'));

    const cells = screen.getAllByTestId('cell');
    expect(cells[0]).toHaveAttribute('data-opacity', '0.35');
    expect(cells[1]).toHaveAttribute('data-opacity', '1');
  });

  it('shows the hovered slice numbers in the center and restores the total on leave', async () => {
    const user = userEvent.setup();
    renderChart();

    const transporteRow = screen.getByText('Transporte');

    await user.hover(transporteRow);

    expect(within(center()).getByText('R$ 100')).toBeInTheDocument();
    expect(within(center()).getByText('10%')).toBeInTheDocument();

    await user.unhover(transporteRow);

    expect(within(center()).getByText('R$ 1000')).toBeInTheDocument();
  });

  it('follows keyboard focus across the legend rows', async () => {
    const user = userEvent.setup();
    renderChart();

    const rows = screen.getAllByRole('listitem');

    await user.tab();
    expect(rows[0]).toHaveFocus();
    expect(within(center()).getByText('R$ 300')).toBeInTheDocument();

    await user.tab();
    expect(rows[1]).toHaveFocus();
    expect(within(center()).getByText('R$ 100')).toBeInTheDocument();
  });

  it('highlights the slice when the pointer enters a slice of the pie and clears it on leave', () => {
    renderChart();

    fireEvent.mouseOver(screen.getByTestId('pie-enter'));

    expect(within(center()).getByText('Mercado')).toBeInTheDocument();
    expect(within(center()).getByText('R$ 300')).toBeInTheDocument();

    fireEvent.mouseOut(screen.getByTestId('pie-leave'));

    expect(within(center()).getByText('Total')).toBeInTheDocument();
    expect(within(center()).getByText('R$ 1000')).toBeInTheDocument();
  });

  it('falls back to the raw value and a rounded percentage when no formatter is given', () => {
    render(<DonutChart data={data} centerLabel="Total" ariaLabel="Saídas" />);

    expect(within(center()).getByText('Total')).toBeInTheDocument();
    expect(within(center()).getByText('1000')).toBeInTheDocument();

    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0] as HTMLElement).getByText('300')).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText('30%')).toBeInTheDocument();
  });

  it('clears the active slice when the pie reports an index outside the data', () => {
    renderChart();

    fireEvent.mouseOver(screen.getByTestId('pie-enter'));
    expect(within(center()).getByText('Mercado')).toBeInTheDocument();

    fireEvent.mouseOver(screen.getByTestId('pie-enter-invalid'));

    expect(within(center()).getByText('Total')).toBeInTheDocument();
  });

  it('renders a single slice without padding angle', () => {
    render(
      <DonutChart
        data={[{ id: 'only', label: 'Único', value: 10 }]}
        centerLabel="Total"
        ariaLabel="Saídas"
      />,
    );

    expect(screen.getAllByTestId('cell')).toHaveLength(1);
  });

  it('renders no center label when none is given', () => {
    render(<DonutChart data={data} ariaLabel="Saídas" />);

    const label = center().querySelector('span');
    expect(label).toHaveTextContent('');
  });

  it('shows 0% shares when every slice is worth zero', () => {
    render(
      <DonutChart
        data={[
          { id: 'a', label: 'A', value: 0 },
          { id: 'b', label: 'B', value: 0 },
        ]}
        centerLabel="Total"
        ariaLabel="Saídas"
      />,
    );

    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0] as HTMLElement).getByText('0%')).toBeInTheDocument();
    expect(within(center()).getByText('0')).toBeInTheDocument();
  });

  it('cycles the palette when it is shorter than the data', () => {
    renderChart({ colors: ['#2563eb'] });

    const cells = screen.getAllByTestId('cell');
    expect(cells[0]).toHaveAttribute('data-fill', '#2563eb');
    expect(cells[1]).toHaveAttribute('data-fill', '#2563eb');
  });

  it('falls back to the neutral color when the palette is empty', () => {
    renderChart({ colors: [] });

    expect(screen.getAllByTestId('cell')[0]).toHaveAttribute('data-fill', '#64748b');
  });

  it('uses the given size for the box and the thickness for the ring hole', () => {
    renderChart({ size: 320, thickness: 0.5 });

    // O tamanho fica no contêiner do anel; o `role="img"` é o filho que só
    // carrega a semântica, para não tornar o centro apresentacional.
    const ringBox = screen.getByRole('img').parentElement;

    expect(ringBox).toHaveStyle({ width: '320px', height: '320px' });
    // 0.5 de espessura → o buraco ocupa metade do raio externo.
    expect(screen.getByTestId('pie')).toHaveAttribute('data-inner-radius', '50%');
    expect(screen.getByTestId('pie')).toHaveAttribute('data-outer-radius', '100%');
    expect(screen.getByTestId('pie')).toHaveAttribute('data-count', '3');
  });

  it('defaults to a 208px ring with the hole at 68% of the radius', () => {
    renderChart();

    expect(screen.getByRole('img').parentElement).toHaveStyle({ width: '208px', height: '208px' });
    expect(screen.getByTestId('pie')).toHaveAttribute('data-inner-radius', '68%');
  });
});

describe('DonutChart acessibilidade', () => {
  it('should expose the ring as an image and keep the legend readable', () => {
    // `role="img"` torna a subárvore apresentacional: se ele envolvesse a
    // legenda, os valores e o `aria-live` do centro sumiriam do leitor de tela.
    renderChart();

    expect(screen.getByRole('img', { name: 'Saídas por categoria' })).toBeInTheDocument();
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(center()).toHaveAttribute('aria-live', 'polite');
  });
});
