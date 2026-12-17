import { ReceiptData } from '../receipt/schemas';
import { ReceiptFieldStatusMap } from '../receipt/enum';
import {
  mapField,
  mapFieldObject,
  objToReceiptData,
  parseAmount,
  receiptApiDataToDomain,
  receiptDataToApiData,
  toDateOnly,
  toDateString,
  toReceiptData,
} from '../receipt/services/api/converter';

import type { TReceiptData } from '../receipt/schemas';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const found = ReceiptFieldStatusMap.FOUND;
const notFound = ReceiptFieldStatusMap.NOT_FOUND;

const emptyData: TReceiptData = {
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
};

describe('parseAmount', () => {
  it('parses a decimal serialized as string', () => {
    expect(parseAmount('1850.00', 'fine')).toBe(1850);
  });

  it('keeps a number untouched', () => {
    expect(parseAmount(10.5, 'fine')).toBe(10.5);
  });

  it.each([null, undefined, ''])('returns undefined for %p', (value) => {
    expect(parseAmount(value, 'fine')).toBeUndefined();
  });

  it('throws naming the field when the value is not numeric', () => {
    expect(() => parseAmount('abc', 'fine')).toThrow('Invalid receipt fine: abc');
  });
});

describe('toDateString', () => {
  it('formats a Date as YYYY-MM-DD', () => {
    expect(toDateString(createdAt, 'due_date')).toBe('2026-01-01');
  });

  it.each([null, undefined])('returns undefined for %p', (value) => {
    expect(toDateString(value, 'due_date')).toBeUndefined();
  });

  it('throws when the Date cannot be formatted', () => {
    expect(() => toDateString(new Date('nope'), 'due_date'))
      .toThrow('Invalid receipt due_date');
  });
});

describe('toDateOnly', () => {
  it('parses a YYYY-MM-DD string at UTC midnight', () => {
    expect(toDateOnly('2026-03-01', 'due_date')).toEqual(new Date('2026-03-01T00:00:00.000Z'));
  });

  it.each([null, undefined, ''])('returns undefined for %p', (value) => {
    expect(toDateOnly(value, 'due_date')).toBeUndefined();
  });

  it('throws when the string is not a date', () => {
    expect(() => toDateOnly('nope', 'due_date')).toThrow('Invalid receipt due_date: nope');
  });
});

describe('mapField', () => {
  it('keeps the status and applies the mapper to the value', () => {
    expect(mapField({ value: '10.50', status: found }, (value) => Number(value))).toEqual({
      value: 10.5,
      status: found,
    });
  });

  it('leaves the value undefined without calling the mapper', () => {
    const mapper = jest.fn();

    expect(mapField({ status: notFound }, mapper)).toEqual({ value: undefined, status: notFound });
    expect(mapper).not.toHaveBeenCalled();
  });
});

describe('mapFieldObject', () => {
  it('marks a parsed value as FOUND', () => {
    expect(mapFieldObject('paid_amount', { paid_amount: '10.50' }, Number)).toEqual({
      value: 10.5,
      status: found,
    });
  });

  it('marks an absent field as NOT_FOUND', () => {
    expect(mapFieldObject('paid_amount', {}, Number)).toEqual({
      value: undefined,
      status: notFound,
    });
  });
});

describe('toReceiptData', () => {
  it('parses the dates and the decimals of the wire payload', () => {
    const data = toReceiptData({
      ...(emptyData as Record<string, unknown>),
      due_date: { value: '2026-03-01', status: found },
      payment_date: { value: '2026-03-02', status: found },
      paid_amount: { value: '10.50', status: found },
      barcode: { value: '123', status: found },
    } as never);

    expect(data.due_date.value).toEqual(new Date('2026-03-01T00:00:00.000Z'));
    expect(data.payment_date.value).toEqual(new Date('2026-03-02T00:00:00.000Z'));
    expect(data.paid_amount.value).toBe(10.5);
    expect(data.barcode.value).toBe('123');
  });

  it('leaves every field undefined when nothing was extracted', () => {
    expect(toReceiptData(emptyData as unknown as Parameters<typeof toReceiptData>[0])).toMatchObject({
      paid_amount: { value: undefined, status: notFound },
    });
  });

  it('throws when the wire payload carries an invalid date', () => {
    expect(() =>
      toReceiptData({
        ...(emptyData as Record<string, unknown>),
        due_date: { value: 'nope', status: found },
      } as never),
    ).toThrow('Invalid receipt due_date: nope');
  });
});

describe('receiptDataToApiData', () => {
  it('formats the dates and keeps the decimals as numbers', () => {
    const data = ReceiptData.tryCreate({
      ...emptyData,
      due_date: { value: createdAt, status: found },
      payment_date: { value: createdAt, status: found },
      paid_amount: { value: 10.5, status: found },
    });

    const apiData = receiptDataToApiData(data);

    expect(apiData.due_date).toEqual({ value: '2026-01-01', status: found });
    expect(apiData.paid_amount).toEqual({ value: 10.5, status: found });
  });

  it('keeps the undefined values undefined', () => {
    const data = ReceiptData.tryCreate(emptyData);

    expect(receiptDataToApiData(data).due_date).toEqual({ value: undefined, status: notFound });
  });
});

describe('objToReceiptData', () => {
  it('builds the extraction from the raw form values', () => {
    const data = objToReceiptData({
      paid_amount: '10.50',
      due_date: '2026-03-01',
      payment_date: '2026-03-02',
      payer: 'Payer',
    });

    expect(data).toMatchObject({
      paid_amount: { value: 10.5, status: found },
      payer: { value: 'Payer', status: found },
      due_date: { value: new Date('2026-03-01T00:00:00.000Z'), status: found },
    });
  });

  it('marks the absent fields as NOT_FOUND', () => {
    expect(objToReceiptData({}).payer).toEqual({ value: undefined, status: notFound });
  });

  it('throws when a raw date is malformed', () => {
    expect(() => objToReceiptData({ due_date: '31/12/2026' }))
      .toThrow('Invalid receipt due_date');
  });
});

describe('converter — payload completo', () => {
  /** Todo campo com valor: sem isso as arrows de `toReceiptData`/`receiptDataToApiData` nunca rodam. */
  const fullApiData = {
    fine: { value: '1.00', status: found },
    payer: { value: 'Payer', status: found },
    barcode: { value: '123', status: found },
    due_date: { value: '2026-03-01', status: found },
    discount: { value: '2.00', status: found },
    category: { value: 'sub-1', status: found },
    interest: { value: '3.00', status: found },
    description: { value: 'Aluguel', status: found },
    paid_amount: { value: '10.50', status: found },
    beneficiary: { value: 'Beneficiário', status: found },
    payment_date: { value: '2026-03-02', status: found },
    total_charges: { value: '4.00', status: found },
    authentication: { value: 'auth', status: found },
    transaction_id: { value: 'transaction-1', status: found },
    effective_payer: { value: 'Efetivo', status: found },
    document_amount: { value: '5.00', status: found },
    source_institution: { value: 'Banco', status: found },
    destination_institution: { value: 'Destino', status: found },
  };

  it('converts every field of the wire payload', () => {
    const data = toReceiptData(fullApiData as never);

    expect(data).toMatchObject({
      fine: { value: 1, status: found },
      payer: { value: 'Payer', status: found },
      barcode: { value: '123', status: found },
      due_date: { value: new Date('2026-03-01T00:00:00.000Z'), status: found },
      discount: { value: 2, status: found },
      category: { value: 'sub-1', status: found },
      interest: { value: 3, status: found },
      description: { value: 'Aluguel', status: found },
      paid_amount: { value: 10.5, status: found },
      beneficiary: { value: 'Beneficiário', status: found },
      payment_date: { value: new Date('2026-03-02T00:00:00.000Z'), status: found },
      total_charges: { value: 4, status: found },
      authentication: { value: 'auth', status: found },
      transaction_id: { value: 'transaction-1', status: found },
      effective_payer: { value: 'Efetivo', status: found },
      document_amount: { value: 5, status: found },
      source_institution: { value: 'Banco', status: found },
      destination_institution: { value: 'Destino', status: found },
    });
  });

  it('turns every field back into the wire payload', () => {
    const domain = ReceiptData.tryCreate(toReceiptData(fullApiData as never));
    const apiData = receiptDataToApiData(domain);

    expect(apiData).toMatchObject({
      fine: { value: 1, status: found },
      payer: { value: 'Payer', status: found },
      barcode: { value: '123', status: found },
      due_date: { value: '2026-03-01', status: found },
      discount: { value: 2, status: found },
      category: { value: 'sub-1', status: found },
      interest: { value: 3, status: found },
      description: { value: 'Aluguel', status: found },
      paid_amount: { value: 10.5, status: found },
      beneficiary: { value: 'Beneficiário', status: found },
      payment_date: { value: '2026-03-02', status: found },
      total_charges: { value: 4, status: found },
      authentication: { value: 'auth', status: found },
      transaction_id: { value: 'transaction-1', status: found },
      effective_payer: { value: 'Efetivo', status: found },
      document_amount: { value: 5, status: found },
      source_institution: { value: 'Banco', status: found },
      destination_institution: { value: 'Destino', status: found },
    });
  });

  it('builds every field from the raw form values', () => {
    const data = objToReceiptData({
      fine: '1.00',
      payer: 'Payer',
      barcode: '123',
      due_date: '2026-03-01',
      discount: '2.00',
      category: 'sub-1',
      interest: '3.00',
      description: 'Aluguel',
      paid_amount: '10.50',
      beneficiary: 'Beneficiário',
      payment_date: '2026-03-02',
      total_charges: '4.00',
      authentication: 'auth',
      transaction_id: 'transaction-1',
      effective_payer: 'Efetivo',
      document_amount: '5.00',
      source_institution: 'Banco',
      destination_institution: 'Destino',
    });

    expect(data).toMatchObject({
      fine: { value: 1, status: found },
      due_date: { value: new Date('2026-03-01T00:00:00.000Z'), status: found },
      paid_amount: { value: 10.5, status: found },
      document_amount: { value: 5, status: found },
      destination_institution: { value: 'Destino', status: found },
    });
  });

  it('marks a field whose mapper returned undefined as NOT_FOUND', () => {
    expect(mapFieldObject('paid_amount', { paid_amount: 'abc' }, () => undefined)).toEqual({
      value: undefined,
      status: notFound,
    });
  });
});

describe('receiptApiDataToDomain', () => {
  it('keeps the extracted data when the payload carries one', () => {
    const receipt = receiptApiDataToDomain({
      id: 'receipt-1',
      status: 'PROCESSED',
      file_name: 'recibo.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: '2026-01-01T00:00:00.000Z',
      data: {
        ...(emptyData as Record<string, unknown>),
        paid_amount: { value: '10.50', status: found },
      },
    } as never);

    expect(receipt.data?.paid_amount.value).toBe(10.5);
  });

  it('omits the extracted data when the payload has none', () => {
    const receipt = receiptApiDataToDomain({
      id: 'receipt-1',
      status: 'RECEIVED',
      file_name: 'recibo.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: '2026-01-01T00:00:00.000Z',
    });

    expect(receipt.data).toBeUndefined();
  });
});
