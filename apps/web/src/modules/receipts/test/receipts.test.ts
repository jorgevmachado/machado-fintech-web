import { Payment } from '../payment/schemas';
import { Receipt, ReceiptData } from '../receipt/schemas';
import {
  ReceiptFieldStatusMap,
  ReceiptProcessingStatusMap,
  ReceiptTransactionKindMap,
} from '../receipt/enum';
import { ReceiptRules } from '../rules/schemas';
import {
  allowedNormalizationsFor,
  allowedParsersFor,
  allowedStrategiesFor,
  DATE_FIELDS,
  FALLBACK_FIELDS,
  MONEY_FIELDS,
  ReceiptFieldNamesMap,
  ReceiptFieldStrategiesMap,
  ReceiptNormalizationsMap,
  ReceiptParsersMap,
} from '../rules/enum';

import type { TPayment } from '../payment/schemas';
import type { TReceipt, TReceiptData } from '../receipt/schemas';
import type { TReceiptRules } from '../rules/schemas';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-02-01T00:00:00.000Z');

const notFound = ReceiptFieldStatusMap.NOT_FOUND;

function emptyData(overrides: Partial<TReceiptData> = {}): TReceiptData {
  return {
    fine: { status: notFound },
    payer: { status: notFound },
    barcode: { status: notFound },
    due_date: { status: notFound },
    discount: { status: notFound },
    category: { status: notFound },
    interest: { status: notFound },
    description: { status: notFound },
    paid_amount: { status: notFound },
    beneficiary: { status: notFound },
    payment_date: { status: notFound },
    total_charges: { status: notFound },
    authentication: { status: notFound },
    transaction_id: { status: notFound },
    effective_payer: { status: notFound },
    document_amount: { status: notFound },
    source_institution: { status: notFound },
    destination_institution: { status: notFound },
    ...overrides,
  };
}

const receiptProps: TReceipt = {
  id: 'receipt-1',
  status: ReceiptProcessingStatusMap.PROCESSED,
  file_name: 'recibo.pdf',
  file_type: 'application/pdf',
  file_size: '1024',
  created_at: createdAt,
  updated_at: updatedAt,
};

describe('receipt enums', () => {
  it('exposes every processing status the OCR worker can report', () => {
    expect(Object.values(ReceiptProcessingStatusMap)).toEqual([
      'FAILED',
      'RECEIVED',
      'PROCESSED',
      'PROCESSING',
    ]);
  });

  it('exposes the three field extraction statuses', () => {
    expect(Object.values(ReceiptFieldStatusMap)).toEqual([
      'FOUND',
      'NOT_FOUND',
      'AMBIGUOUS',
    ]);
  });

  it('exposes the transaction kinds accepted by the confirm endpoint', () => {
    expect(Object.values(ReceiptTransactionKindMap)).toEqual([
      'SIMPLE',
      'INSTALLMENT',
      'RECURRING',
    ]);
  });
});

describe('ReceiptData', () => {
  it('accepts a payload without any extracted value', () => {
    expect(ReceiptData.tryCreate(emptyData())).toMatchObject({
      paid_amount: { status: notFound },
    });
  });

  it('keeps the extraction status when the value is present', () => {
    const data = ReceiptData.tryCreate(emptyData({
      paid_amount: { value: 10.5, status: ReceiptFieldStatusMap.FOUND },
    }));

    expect(data.paid_amount).toEqual({ value: 10.5, status: 'FOUND' });
  });

  it('rejects an unparseable due_date instead of letting it reach the screen', () => {
    expect(() =>
      ReceiptData.tryCreate(emptyData({
        due_date: { value: new Date('not-a-date'), status: ReceiptFieldStatusMap.FOUND },
      })),
    ).toThrow('Invalid receipt due_date');
  });

  it('rejects an unparseable payment_date', () => {
    expect(() =>
      ReceiptData.tryCreate(emptyData({
        payment_date: { value: new Date('nope'), status: ReceiptFieldStatusMap.FOUND },
      })),
    ).toThrow('Invalid receipt payment_date');
  });

  it('round-trips every field through toInterface', () => {
    const data = ReceiptData.tryCreate(emptyData({
      due_date: { value: createdAt, status: ReceiptFieldStatusMap.FOUND },
      payment_date: { value: updatedAt, status: ReceiptFieldStatusMap.FOUND },
    }));

    expect(ReceiptData.toInterface(data)).toEqual({
      ...emptyData(),
      due_date: { value: createdAt, status: 'FOUND' },
      payment_date: { value: updatedAt, status: 'FOUND' },
    });
  });
});

describe('Receipt', () => {
  it('creates the entity with every header field', () => {
    expect(Receipt.tryCreate(receiptProps)).toMatchObject(receiptProps);
  });

  it('wraps the extracted data when the API sends one', () => {
    const receipt = Receipt.tryCreate({
      ...receiptProps,
      data: emptyData({ paid_amount: { value: 10.5, status: ReceiptFieldStatusMap.FOUND } }),
    });

    expect(receipt.data).toBeInstanceOf(ReceiptData);
    expect(receipt.data?.paid_amount.value).toBe(10.5);
  });

  it('leaves the extracted data undefined when the listing omits it', () => {
    expect(Receipt.tryCreate(receiptProps).data).toBeUndefined();
  });

  it('rejects an invalid created_at', () => {
    expect(() => Receipt.tryCreate({ ...receiptProps, created_at: new Date('nope') }))
      .toThrow('Invalid receipt created_at');
  });

  it('rejects an invalid updated_at', () => {
    expect(() => Receipt.tryCreate({ ...receiptProps, updated_at: new Date('nope') }))
      .toThrow('Invalid receipt updated_at');
  });

  it('round-trips through toInterface', () => {
    expect(Receipt.toInterface(Receipt.tryCreate(receiptProps))).toEqual(receiptProps);
  });

  it('leaves data undefined on toInterface when the listing omits it', () => {
    expect(Receipt.toInterface(Receipt.tryCreate(receiptProps))).toMatchObject({
      data: undefined,
    });
  });

  it('serialises the extracted data on toInterface when the detail brings one', () => {
    const receipt = Receipt.tryCreate({
      ...receiptProps,
      data: emptyData({ paid_amount: { value: 10.5, status: ReceiptFieldStatusMap.FOUND } }),
    });

    expect(Receipt.toInterface(receipt).data).toMatchObject({
      paid_amount: { value: 10.5, status: ReceiptFieldStatusMap.FOUND },
    });
  });
});

describe('Payment', () => {
  const paymentProps: TPayment = {
    id: 'payment-1',
    amount: 10.5,
    payer: { id: 'payer-1', name: 'Payer', createdAt },
    receipt: receiptProps,
    subcategory: {
      id: 'sub-1',
      name: 'Mercado',
      order: 1,
      is_active: true,
      created_at: createdAt,
    },
    beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', createdAt },
    payment_date: createdAt,
    source_institution: {
      id: 'institution-1',
      name: 'Banco',
      name_code: 'banco',
      createdAt,
    },
    created_at: createdAt,
  };

  it('creates the entity validating every nested resource', () => {
    const payment = Payment.tryCreate(paymentProps);

    expect(payment).toMatchObject({ id: 'payment-1', amount: 10.5 });
    expect(payment.receipt).toBeInstanceOf(Receipt);
  });

  it('keeps an optional description and destination institution', () => {
    const payment = Payment.tryCreate({
      ...paymentProps,
      description: 'Aluguel',
      destination_institution: paymentProps.source_institution,
      updated_at: updatedAt,
    });

    expect(payment.description).toBe('Aluguel');
    expect(payment.destination_institution).toMatchObject({ name_code: 'banco' });
    expect(payment.updated_at).toEqual(updatedAt);
  });

  it('rejects an invalid created_at', () => {
    expect(() => Payment.tryCreate({ ...paymentProps, created_at: new Date('nope') }))
      .toThrow('Invalid payment created_at');
  });

  it('round-trips through toInterface', () => {
    expect(Payment.toInterface(Payment.tryCreate(paymentProps))).toMatchObject({
      id: 'payment-1',
      amount: 10.5,
      payment_date: createdAt,
    });
  });
});

describe('ReceiptRules', () => {
  const fieldRule = {
    id: 'field-1',
    field_name: 'paid_amount' as const,
    configuration: { strategy: 'not_found' as const },
    is_active: true,
    created_at: createdAt,
  };

  const rulesProps: TReceiptRules = {
    id: 'rules-1',
    name: 'Padrão',
    institution_id: 'institution-1',
    institution_code: 'banco',
    scope: 'private',
    is_active: true,
    identification_rules: [{ id: 'rule-1', pattern: 'BANCO', weight: 10, is_active: true }],
    field_rules: [fieldRule],
    created_at: createdAt,
  };

  it('creates the aggregate with both reconciled collections', () => {
    const rules = ReceiptRules.tryCreate(rulesProps);

    expect(rules).toMatchObject({ id: 'rules-1', scope: 'private' });
    expect(rules.identification_rules).toHaveLength(1);
    expect(rules.field_rules).toHaveLength(1);
  });

  it('marks a system profile as read-only', () => {
    expect(ReceiptRules.tryCreate({ ...rulesProps, scope: 'system' }).isReadOnly).toBe(true);
  });

  it('lets a private profile be edited', () => {
    expect(ReceiptRules.tryCreate(rulesProps).isReadOnly).toBe(false);
  });

  it('rejects an invalid profile created_at', () => {
    expect(() => ReceiptRules.tryCreate({ ...rulesProps, created_at: new Date('nope') }))
      .toThrow('Invalid receipt rules created_at');
  });

  it('rejects an invalid updated_at on a nested field rule', () => {
    expect(() =>
      ReceiptRules.tryCreate({
        ...rulesProps,
        field_rules: [{ ...fieldRule, updated_at: new Date('nope') }],
      }),
    ).toThrow('Invalid receipt field rule paid_amount updated_at');
  });

  it('round-trips through toInterface', () => {
    expect(ReceiptRules.toInterface(ReceiptRules.tryCreate(rulesProps))).toEqual(rulesProps);
  });
});

describe('rules enum', () => {
  it('lists every mappable receipt field', () => {
    expect(Object.keys(ReceiptFieldNamesMap)).toHaveLength(18);
    expect(MONEY_FIELDS).toEqual([
      'fine',
      'discount',
      'interest',
      'paid_amount',
      'total_charges',
      'document_amount',
    ]);
    expect(DATE_FIELDS).toEqual(['due_date', 'payment_date']);
  });

  it('restricts a money field to the brazilian decimal parser', () => {
    expect(allowedParsersFor('paid_amount')).toEqual([ReceiptParsersMap.DECIMAL_BR]);
  });

  it('offers both date parsers for a date field', () => {
    expect(allowedParsersFor('due_date')).toEqual([
      ReceiptParsersMap.DATE_NUMERIC_BR,
      ReceiptParsersMap.DATE_MONTH_NAME_PT_BR,
    ]);
  });

  it('falls back to the text parser for a free-form field', () => {
    expect(allowedParsersFor('barcode')).toEqual([ReceiptParsersMap.TEXT]);
  });

  it('only offers a fallback field for effective_payer and document_amount', () => {
    expect(FALLBACK_FIELDS).toEqual({
      effective_payer: 'payer',
      document_amount: 'paid_amount',
    });
  });

  it('offers remove_whitespace only for the barcode', () => {
    expect(allowedNormalizationsFor('barcode', ReceiptParsersMap.TEXT)).toEqual([
      ReceiptNormalizationsMap.STRIP,
      ReceiptNormalizationsMap.REMOVE_WHITESPACE,
    ]);
    expect(allowedNormalizationsFor('payer', ReceiptParsersMap.TEXT)).toEqual([
      ReceiptNormalizationsMap.STRIP,
    ]);
  });

  it('offers ocr_day only for the month-name date parser', () => {
    expect(
      allowedNormalizationsFor('due_date', ReceiptParsersMap.DATE_MONTH_NAME_PT_BR),
    ).toContain(ReceiptNormalizationsMap.OCR_DAY);
    expect(
      allowedNormalizationsFor('due_date', ReceiptParsersMap.DATE_NUMERIC_BR),
    ).not.toContain(ReceiptNormalizationsMap.OCR_DAY);
  });

  it('offers constant and source strategies only for source_institution', () => {
    expect(allowedStrategiesFor('source_institution')).toEqual([
      ReceiptFieldStrategiesMap.REGEX,
      ReceiptFieldStrategiesMap.NOT_FOUND,
      ReceiptFieldStrategiesMap.SOURCE,
      ReceiptFieldStrategiesMap.CONSTANT,
    ]);
    expect(allowedStrategiesFor('payer')).toEqual([
      ReceiptFieldStrategiesMap.REGEX,
      ReceiptFieldStrategiesMap.NOT_FOUND,
    ]);
  });
});
