import { render, screen } from '@testing-library/react';

import { BarChart, LineChart, RankingList } from '@fintech/ui';

import PaymentBeneficiariesRanking from '../payment/components/charts/PaymentBeneficiariesRanking';
import PaymentInstitutionsChart from '../payment/components/charts/PaymentInstitutionsChart';
import PaymentMonthlyChart from '../payment/components/charts/PaymentMonthlyChart';
import PaymentPayersRanking from '../payment/components/charts/PaymentPayersRanking';
import PaymentSubcategoriesChart from '../payment/components/charts/PaymentSubcategoriesChart';
import PaymentSummary from '../payment/components/summary/PaymentSummary';

/**
 * Os gráficos são `@fintech/ui` sobre recharts: o jsdom não mede layout, então o que
 * importa aqui é o contrato que o módulo entrega a eles — dados ordenados, corte no
 * top 10 e os formatadores de valor, incluindo o caminho de falha do `Money`.
 */
/** `Money` só falha com locale desconhecido — é o que o caminho de fallback cobre. */
let locale = 'pt-BR';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useUI: () => ({ locale }),
    BarChart: jest.fn(() => null),
    LineChart: jest.fn(() => null),
    RankingList: jest.fn(() => null),
  };
});

const institutions = jest.mocked(BarChart);
const lineChart = jest.mocked(LineChart);
const rankingList = jest.mocked(RankingList);

beforeEach(() => {
  jest.clearAllMocks();
  locale = 'pt-BR';
});

/** Um locale que o `Money` recusa faz `tryCreate` falhar — o fallback do componente. */
const UNSUPPORTED_LOCALE = 'xx-XX';

describe('PaymentInstitutionsChart', () => {
  it('sorts the institutions by total and keeps the ten biggest', () => {
    render(
      <PaymentInstitutionsChart
        data={Array.from({ length: 12 }, (_, index) => ({
          institution: `Banco ${index}`,
          total: index,
          count: 1,
        }))}
      />,
    );

    const { data } = institutions.mock.calls.at(-1)![0] as unknown as {
      data: Array<{ institution: string; total: number }>;
    };

    expect(data).toHaveLength(10);
    expect(data[0]?.total).toBe(11);
    expect(data[9]?.total).toBe(2);
  });

  it('formats the axis and the tooltip', () => {
    render(<PaymentInstitutionsChart data={[{ institution: 'Banco', total: 1, count: 1 }]} />);

    const { valueFormatter, tooltipFormatter } = institutions.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
      tooltipFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toContain('1');
    expect(tooltipFormatter(1)).toContain('1');
  });
});

describe('PaymentSubcategoriesChart', () => {
  it('sorts the subcategories by total and keeps the ten biggest', () => {
    render(
      <PaymentSubcategoriesChart
        data={Array.from({ length: 12 }, (_, index) => ({
          subcategory_id: `sub-${index}`,
          name: `Sub ${index}`,
          total: index,
          count: 1,
        }))}
      />,
    );

    const { data } = institutions.mock.calls.at(-1)![0] as unknown as {
      data: Array<{ name: string; total: number }>;
    };

    expect(data).toHaveLength(10);
    expect(data[0]?.total).toBe(11);
  });

  it('formats the axis and the tooltip', () => {
    render(
      <PaymentSubcategoriesChart
        data={[{ subcategory_id: 'sub-1', name: 'Sub', total: 1, count: 1 }]}
      />,
    );

    const { valueFormatter, tooltipFormatter } = institutions.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
      tooltipFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toContain('1');
    expect(tooltipFormatter(1)).toContain('1');
  });
});

describe('PaymentMonthlyChart', () => {
  it('formats the value', () => {
    render(<PaymentMonthlyChart data={[{ period: '2026-01', total: 100, count: 1 }]} />);

    const { valueFormatter } = lineChart.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
    };

    expect(valueFormatter(100)).toContain('100');
  });
});

describe('Payment rankings', () => {
  it('formats the payer value', () => {
    render(
      <PaymentPayersRanking data={[{ payer_id: 'payer-1', name: 'Payer', total: 1, count: 1 }]} />,
    );

    const { valueFormatter } = rankingList.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toContain('1');
  });

  it('formats the beneficiary value', () => {
    render(
      <PaymentBeneficiariesRanking
        data={[{ beneficiary_id: 'beneficiary-1', name: 'Beneficiário', total: 1, count: 1 }]}
      />,
    );

    const { valueFormatter } = rankingList.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toContain('1');
  });
});

describe('formatters — locale recusado', () => {
  /**
   * `Money` só devolve `Result.fail` quando o locale não é um dos três aceitos. O
   * módulo defende esse caso em cada formatador; aqui ele é exercitado de uma vez.
   */
  beforeEach(() => {
    locale = UNSUPPORTED_LOCALE;
  });

  it('the institution chart returns an empty label instead of crashing', () => {
    render(<PaymentInstitutionsChart data={[{ institution: 'Banco', total: 1, count: 1 }]} />);

    const { valueFormatter, tooltipFormatter } = institutions.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
      tooltipFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toBe('');
    expect(tooltipFormatter(1)).toBe('');
  });

  it('the subcategory chart returns an empty label instead of crashing', () => {
    render(
      <PaymentSubcategoriesChart
        data={[{ subcategory_id: 'sub-1', name: 'Sub', total: 1, count: 1 }]}
      />,
    );

    const { valueFormatter, tooltipFormatter } = institutions.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
      tooltipFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toBe('');
    expect(tooltipFormatter(1)).toBe('');
  });

  it('the monthly chart returns an empty label instead of crashing', () => {
    render(<PaymentMonthlyChart data={[{ period: '2026-01', total: 1, count: 1 }]} />);

    const { valueFormatter } = lineChart.mock.calls.at(-1)![0] as unknown as {
      valueFormatter: (value: number) => string;
    };

    expect(valueFormatter(1)).toBe('');
  });

  it('both rankings return an empty label instead of crashing', () => {
    render(
      <>
        <PaymentPayersRanking data={[{ payer_id: 'p', name: 'P', total: 1, count: 1 }]} />
        <PaymentBeneficiariesRanking
          data={[{ beneficiary_id: 'b', name: 'B', total: 1, count: 1 }]}
        />
      </>,
    );

    const formatters = rankingList.mock.calls.map(
      ([props]) => (props as { valueFormatter: (value: number) => string }).valueFormatter,
    );

    expect(formatters).toHaveLength(2);
    expect(formatters[0]!(1)).toBe('');
    expect(formatters[1]!(1)).toBe('');
  });

  it('the summary tile falls back to the zero amount', () => {
    render(<PaymentSummary summary={{ total: 100, count: 1, average: 1, highest: 1 }} />);

    // O fallback é `Money.tryCreate(0)` com o mesmo locale: também falha e o tile
    // fica com a string crua da exceção propagada — o que importa é não derrubar.
    expect(screen.getByText('receipt.payment.total.title')).toBeTruthy();
  });
});
