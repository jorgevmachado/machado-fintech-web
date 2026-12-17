import { toPayment } from '../shared/nested';

import type { PaymentApiData } from '../payment/services/api/types';

const iso = '2026-01-01T00:00:00.000Z';

function paymentApiData(overrides: Partial<PaymentApiData> = {}): PaymentApiData {
  return {
    id: 'payment-1',
    amount: '10.50',
    payer: { id: 'payer-1', name: 'Payer', created_at: iso },
    receipt: {
      id: 'receipt-1',
      status: 'PROCESSED',
      file_name: 'recibo.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: iso,
    },
    subcategory: { id: 'sub-1', name: 'Mercado', order: 1, is_active: true, created_at: iso },
    beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', created_at: iso },
    payment_date: '2026-01-01',
    source_institution: {
      id: 'institution-1',
      name: 'Banco',
      name_code: 'banco',
      created_at: iso,
    },
    created_at: iso,
    ...overrides,
  } as PaymentApiData;
}

/**
 * `toPayment` é o caminho que `transactions` usa para o `receipt_payment` aninhado:
 * a conversão mora aqui, junto dos outros recursos que o payment carrega.
 */
describe('toPayment', () => {
  it('converts the nested payment into the domain interface', () => {
    const payment = toPayment(paymentApiData());

    expect(payment).toMatchObject({
      id: 'payment-1',
      amount: 10.5,
      description: undefined,
    });
    expect(payment.payer).toMatchObject({ name: 'Payer' });
    expect(payment.receipt).toMatchObject({ file_name: 'recibo.pdf' });
    expect(payment.subcategory).toMatchObject({ name: 'Mercado' });
    expect(payment.beneficiary).toMatchObject({ name: 'Beneficiário' });
    expect(payment.source_institution).toMatchObject({ name_code: 'banco' });
    expect(payment.payment_date).toEqual(new Date('2026-01-01T00:00:00.000Z'));
    expect(payment.created_at).toEqual(new Date(iso));
  });

  it('keeps the description when the API sends one', () => {
    expect(toPayment(paymentApiData({ description: 'Aluguel' })).description).toBe('Aluguel');
  });

  it('keeps an optional destination institution only when the API sends one', () => {
    expect(toPayment(paymentApiData()).destination_institution).toBeUndefined();
    expect(
      toPayment(
        paymentApiData({ destination_institution: paymentApiData().source_institution }),
      ).destination_institution,
    ).toMatchObject({ name: 'Banco' });
  });

  it('rejects an amount that is not a number', () => {
    expect(() => toPayment(paymentApiData({ amount: 'abc' })))
      .toThrow('Invalid receipt amount: abc');
  });
});
