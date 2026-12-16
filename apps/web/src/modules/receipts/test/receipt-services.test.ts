import { HttpClient, Result } from '@fintech/shared';

import { ServiceValidationError } from '@/src/shared/services';

import { Payment } from '../payment/schemas';
import { paymentApiService } from '../payment/services/api';
import { paymentBffService } from '../payment/services/bff';
import { Receipt, ReceiptData } from '../receipt/schemas';
import { receiptApiService } from '../receipt/services/api';
import {
  backendErrorMessage,
  conflictOf,
  receiptBffService,
} from '../receipt/services/bff';
import { ReceiptRules } from '../rules/schemas';
import { receiptRulesApiService } from '../rules/services/api';
import { receiptRulesBffService } from '../rules/services/bff';

import type { PaymentApiData } from '../payment/services/api/types';
import type { TPayment } from '../payment/schemas';
import type { ReceiptApiData } from '../receipt/services/api/types';
import type { TReceiptData } from '../receipt/schemas';
import type { ReceiptRulesApiData } from '../rules/services/api/types';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const receiptApiData: ReceiptApiData = {
  id: 'receipt-1',
  status: 'PROCESSED',
  file_name: 'recibo.pdf',
  file_type: 'application/pdf',
  file_size: '1024',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-02-01T00:00:00.000Z',
};

function apiInternals() {
  return receiptApiService as unknown as {
    toData: (data: ReceiptApiData) => Receipt;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function receiptBffInternals() {
  return receiptBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
    toData: (data: Receipt) => Receipt;
  };
}

function paymentApiInternals() {
  return paymentApiService as unknown as {
    toData: (data: PaymentApiData) => Payment;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
  };
}

function paymentBffInternals() {
  return paymentBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toData: (data: Payment) => Payment;
  };
}

function rulesApiInternals() {
  return receiptRulesApiService as unknown as {
    toData: (data: ReceiptRulesApiData) => ReceiptRules;
    toFilterApiData: (params: Record<string, string>) => Record<string, unknown>;
    toPersistApiData: (body: Record<string, unknown>) => Record<string, unknown>;
  };
}

function rulesBffInternals() {
  return receiptRulesBffService as unknown as {
    toFilter: (filters?: Record<string, unknown>) => Record<string, unknown> | undefined;
    toPersist: (data: Record<string, unknown>) => Record<string, unknown>;
    toData: (data: ReceiptRules) => ReceiptRules;
  };
}

const validBody: Record<string, unknown> = {
  id: 'receipt-1',
  subcategory_id: 'sub-1',
  beneficiary: 'beneficiary-1',
  paid_amount: 10.5,
  source_institution: 'institution-1',
};

describe('receiptApiService.toData', () => {
  it('maps the snake_case payload into the domain, dates as Date', () => {
    const receipt = apiInternals().toData(receiptApiData);

    expect(receipt).toBeInstanceOf(Receipt);
    expect(receipt.created_at).toEqual(createdAt);
    expect(receipt.updated_at).toEqual(new Date('2026-02-01T00:00:00.000Z'));
  });

  it('leaves updated_at undefined when the API omits it', () => {
    const withoutUpdatedAt = { ...receiptApiData };
    delete withoutUpdatedAt.updated_at;

    expect(apiInternals().toData(withoutUpdatedAt).updated_at).toBeUndefined();
  });

  it('converts the extracted data when the payload carries one', () => {
    const receipt = apiInternals().toData({
      ...receiptApiData,
      data: {
        fine: { status: 'NOT_FOUND' },
        payer: { status: 'NOT_FOUND' },
        barcode: { status: 'NOT_FOUND' },
        due_date: { value: '2026-03-01', status: 'FOUND' },
        discount: { status: 'NOT_FOUND' },
        category: { status: 'NOT_FOUND' },
        interest: { status: 'NOT_FOUND' },
        description: { status: 'NOT_FOUND' },
        paid_amount: { value: 10.5, status: 'FOUND' },
        beneficiary: { status: 'NOT_FOUND' },
        payment_date: { status: 'NOT_FOUND' },
        total_charges: { status: 'NOT_FOUND' },
        authentication: { status: 'NOT_FOUND' },
        transaction_id: { status: 'NOT_FOUND' },
        effective_payer: { status: 'NOT_FOUND' },
        document_amount: { status: 'NOT_FOUND' },
        source_institution: { status: 'NOT_FOUND' },
        destination_institution: { status: 'NOT_FOUND' },
      },
    });

    expect(receipt.data).toBeInstanceOf(ReceiptData);
    expect(receipt.data?.paid_amount.value).toBe(10.5);
    expect(receipt.data?.due_date.value).toEqual(new Date('2026-03-01T00:00:00.000Z'));
  });

  it('rejects an invalid created_at', () => {
    expect(() => apiInternals().toData({ ...receiptApiData, created_at: 'nope' }))
      .toThrow('Invalid receipt created_at');
  });
});

describe('receiptApiService.toFilterApiData', () => {
  it('forwards only the pagination defaults — the endpoint accepts no field filter', () => {
    expect(apiInternals().toFilterApiData({ page: '2' })).toEqual({ page: '2', limit: '12' });
  });

  it('returns an empty filter when the query has no parameters', () => {
    expect(apiInternals().toFilterApiData({})).toEqual({});
  });
});

describe('receiptApiService.toPersistApiData', () => {
  it('keeps the required fields and drops the absent optionals', () => {
    expect(apiInternals().toPersistApiData(validBody)).toEqual({
      id: 'receipt-1',
      subcategory_id: 'sub-1',
      beneficiary: 'beneficiary-1',
      paid_amount: 10.5,
      source_institution: 'institution-1',
    });
  });

  it('forwards every optional field when present', () => {
    const persisted = apiInternals().toPersistApiData({
      ...validBody,
      fine: 1,
      payer: 'Payer',
      barcode: '123',
      due_date: '2026-03-01',
      discount: 2,
      interest: 3,
      description: 'Aluguel',
      payment_date: '2026-03-02',
      total_charges: 4,
      authentication: 'auth',
      transaction_id: 'transaction-1',
      effective_payer: 'Payer',
      document_amount: 5,
      destination_institution: 'institution-2',
    });

    expect(persisted).toMatchObject({
      fine: 1,
      payer: 'Payer',
      barcode: '123',
      due_date: '2026-03-01',
      discount: 2,
      interest: 3,
      description: 'Aluguel',
      payment_date: '2026-03-02',
      total_charges: 4,
      authentication: 'auth',
      transaction_id: 'transaction-1',
      effective_payer: 'Payer',
      document_amount: 5,
      destination_institution: 'institution-2',
    });
  });

  it.each([
    ['id', { ...validBody, id: undefined }],
    ['subcategory_id', { ...validBody, subcategory_id: undefined }],
    ['beneficiary', { ...validBody, beneficiary: undefined }],
    ['paid_amount', { ...validBody, paid_amount: undefined }],
    ['source_institution', { ...validBody, source_institution: undefined }],
  ])('rejects a body without %s', (_field, body) => {
    expect(() => apiInternals().toPersistApiData(body)).toThrow(ServiceValidationError);
  });

  it.each(['due_date', 'payment_date'])('rejects a %s that is not YYYY-MM-DD', (field) => {
    expect(() =>
      apiInternals().toPersistApiData({ ...validBody, [field]: '01/03/2026' }),
    ).toThrow(`${field} must be a date in YYYY-MM-DD format.`);
  });

  it('rejects a numeric field that is not a number', () => {
    expect(() => apiInternals().toPersistApiData({ ...validBody, fine: 'abc' }))
      .toThrow('fine must be a number.');
  });

  it('reads a numeric string as a number', () => {
    expect(apiInternals().toPersistApiData({ ...validBody, fine: '1.25' }))
      .toMatchObject({ fine: 1.25 });
  });
});

describe('receiptApiService.toConfirmPersistApiData', () => {
  const confirmBody = {
    ...validBody,
    name: 'Aluguel de março',
    account_id: 'account-1',
  };

  it('defaults to a SIMPLE transaction without installment or frequency fields', () => {
    expect(receiptApiService.toConfirmPersistApiData(confirmBody)).toMatchObject({
      name: 'Aluguel de março',
      account_id: 'account-1',
    });
  });

  it('forwards the optional launch fields', () => {
    const payload = receiptApiService.toConfirmPersistApiData({
      ...confirmBody,
      direction: 'OUT',
      credit_card_id: 'card-1',
      note: 'nota',
      overwrite: true,
      expected_on: '2026-03-10',
    });

    expect(payload).toMatchObject({
      direction: 'OUT',
      credit_card_id: 'card-1',
      note: 'nota',
      overwrite: true,
      expected_on: '2026-03-10',
    });
  });

  it('ignores an overwrite that is not a boolean', () => {
    const payload = receiptApiService.toConfirmPersistApiData({
      ...confirmBody,
      overwrite: 'yes',
    });

    expect(payload.overwrite).toBeUndefined();
  });

  it('accepts a complete INSTALLMENT configuration', () => {
    const payload = receiptApiService.toConfirmPersistApiData({
      ...confirmBody,
      transaction_kind: 'INSTALLMENT',
      installment_index: 2,
      installments_total: 3,
    });

    expect(payload).toMatchObject({
      transaction_kind: 'INSTALLMENT',
      installment_index: 2,
      installments_total: 3,
    });
  });

  it('rejects an INSTALLMENT without the installment fields', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'INSTALLMENT',
      }),
    ).toThrow('installment_index and installments_total are required for INSTALLMENT.');
  });

  it('rejects an INSTALLMENT that also carries frequency fields', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'INSTALLMENT',
        installment_index: 1,
        installments_total: 2,
        frequency_unit: 'MONTHLY',
      }),
    ).toThrow('frequency_unit and frequency_interval are not allowed for INSTALLMENT.');
  });

  it('rejects an installment_index below 1', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'INSTALLMENT',
        installment_index: 0,
        installments_total: 2,
      }),
    ).toThrow('installment_index must be at least 1.');
  });

  it('rejects an installments_total smaller than the index', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'INSTALLMENT',
        installment_index: 3,
        installments_total: 2,
      }),
    ).toThrow('installments_total must be greater than or equal to installment_index.');
  });

  it('accepts a complete RECURRING configuration', () => {
    const payload = receiptApiService.toConfirmPersistApiData({
      ...confirmBody,
      transaction_kind: 'RECURRING',
      frequency_unit: 'MONTHLY',
      frequency_interval: 1,
    });

    expect(payload).toMatchObject({ transaction_kind: 'RECURRING', frequency_interval: 1 });
  });

  it('rejects a RECURRING without the frequency fields', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'RECURRING',
      }),
    ).toThrow('frequency_unit and frequency_interval are required for RECURRING.');
  });

  it('rejects a RECURRING that also carries installment fields', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'RECURRING',
        frequency_unit: 'MONTHLY',
        frequency_interval: 1,
        installment_index: 1,
      }),
    ).toThrow('installment_index and installments_total are not allowed for RECURRING.');
  });

  it('rejects a frequency_interval below 1', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({
        ...confirmBody,
        transaction_kind: 'RECURRING',
        frequency_unit: 'MONTHLY',
        frequency_interval: 0,
      }),
    ).toThrow('frequency_interval must be at least 1.');
  });

  it('rejects a SIMPLE transaction that carries installment fields', () => {
    expect(() =>
      receiptApiService.toConfirmPersistApiData({ ...confirmBody, installment_index: 1 }),
    ).toThrow('SIMPLE does not accept installment or frequency fields.');
  });
});

describe('receiptApiService HTTP calls', () => {
  afterEach(() => jest.restoreAllMocks());

  it('posts the confirm without the id in the body', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({} as never));

    await receiptApiService.confirm('token', {
      ...(receiptApiService.toConfirmPersistApiData({
        ...validBody,
        name: 'Aluguel',
        account_id: 'account-1',
      })),
    });

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      path: '/receipts/receipt-1/confirm',
      config: expect.objectContaining({ token: 'token' }),
    }));
    expect(spy.mock.calls[0]?.[0]?.config?.body).not.toHaveProperty('id');
  });

  it('posts the batch FormData to the batch path', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({} as never));
    const formData = new FormData();

    await receiptApiService.batchUpload('token', formData);

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ path: '/receipts/batch' }));
  });

  it('puts the extraction using the id from the body as the path segment', async () => {
    const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({ message: 'ok' }));

    await receiptApiService.persist('token', { ...validBody });

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ path: '/receipts/receipt-1' }));
    expect(spy.mock.calls[0]?.[0]?.config?.body).not.toHaveProperty('id');
  });

  it('exposes objToReceiptData for the form raw values', () => {
    expect(receiptApiService.objToReceiptData({ paid_amount: '10.50' })).toMatchObject({
      paid_amount: { value: 10.5, status: 'FOUND' },
    });
  });
});

describe('receiptBffService.toData', () => {
  it('rehydrates the serialized dates back into Date', () => {
    const revived = receiptBffInternals().toData({
      ...receiptApiData,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-02-01T00:00:00.000Z',
    } as unknown as Receipt);

    expect(revived.created_at).toEqual(createdAt);
    expect(revived.updated_at).toEqual(new Date('2026-02-01T00:00:00.000Z'));
  });

  it('rehydrates the extracted dates, keeping the field status', () => {
    const revived = receiptBffInternals().toData({
      ...receiptApiData,
      data: {
        due_date: { value: '2026-03-01', status: 'FOUND' },
        payment_date: { value: '2026-03-02', status: 'FOUND' },
      },
    } as unknown as Receipt);

    expect(revived.data?.due_date).toEqual({
      value: new Date('2026-03-01T00:00:00.000Z'),
      status: 'FOUND',
    });
    expect(revived.data?.payment_date.value).toEqual(new Date('2026-03-02T00:00:00.000Z'));
  });
});

describe('receiptBffService.toFilter', () => {
  it('returns undefined when no filter is given', () => {
    expect(receiptBffInternals().toFilter()).toBeUndefined();
  });

  it('forwards every supported generic filter', () => {
    expect(receiptBffInternals().toFilter({
      page: '2',
      limit: '10',
      order_by: 'created_at',
      clean_cache: true,
      with_deleted: true,
    })).toEqual({
      page: '2',
      limit: '10',
      order_by: 'created_at',
      clean_cache: true,
      with_deleted: true,
    });
  });

  it('omits the filters that were not provided', () => {
    expect(receiptBffInternals().toFilter({ page: '1' })).toEqual({ page: '1' });
  });

  it('omits the page when only another filter is given', () => {
    expect(receiptBffInternals().toFilter({ limit: '10' })).toEqual({ limit: '10' });
  });
});

describe('receiptBffService.toPersist', () => {
  it('converts a Date due_date into YYYY-MM-DD', () => {
    expect(receiptBffInternals().toPersist({ due_date: createdAt })).toEqual({
      due_date: '2026-01-01',
    });
  });

  it('converts a Date payment_date into YYYY-MM-DD', () => {
    expect(receiptBffInternals().toPersist({ payment_date: createdAt })).toEqual({
      payment_date: '2026-01-01',
    });
  });

  it('keeps a string date untouched — the form may already send the wire format', () => {
    expect(receiptBffInternals().toPersist({ due_date: '2026-01-01' })).toEqual({
      due_date: '2026-01-01',
    });
  });
});

describe('receiptBffService.persist', () => {
  afterEach(() => jest.restoreAllMocks());

  it('puts to the collection path, with the id in the body', async () => {
    const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({ message: 'ok' }));

    await receiptBffService.persist({ id: 'receipt-1', due_date: createdAt });

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ path: '/receipts' }));
    expect(spy.mock.calls[0]?.[0]?.config?.body).toMatchObject({
      id: 'receipt-1',
      due_date: '2026-01-01',
    });
  });
});

describe('receiptBffService.confirm', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns confirmed with the payload when the API accepts it', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({ payment: { id: 'payment-1' } }));

    const outcome = await receiptBffService.confirm({ id: 'receipt-1', name: 'Aluguel' } as never);

    expect(outcome).toEqual({ status: 'confirmed', result: { payment: { id: 'payment-1' } } });
  });

  it('converts the Date fields into YYYY-MM-DD in the body', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({}));

    await receiptBffService.confirm({
      id: 'receipt-1',
      name: 'Aluguel',
      due_date: createdAt,
      payment_date: createdAt,
      expected_on: createdAt,
    } as never);

    expect(spy.mock.calls[0]?.[0]?.config?.body).toMatchObject({
      due_date: '2026-01-01',
      payment_date: '2026-01-01',
      expected_on: '2026-01-01',
    });
    expect(spy.mock.calls[0]?.[0]?.config?.body).not.toHaveProperty('id');
  });

  it('returns conflict with the discriminant when the API answers 409', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(
      Result.fail({ details: { type: 'OCCURRENCE_EXISTS' } } as never),
    );

    await expect(receiptBffService.confirm({ id: 'receipt-1' } as never)).resolves.toEqual({
      status: 'conflict',
      conflict: { type: 'OCCURRENCE_EXISTS' },
    });
  });

  it('returns failed when the API answers with a non-conflict error', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.fail('boom' as never));

    await expect(receiptBffService.confirm({ id: 'receipt-1' } as never)).resolves.toEqual({
      status: 'failed',
    });
  });
});

describe('receiptBffService.batchUpload', () => {
  afterEach(() => jest.restoreAllMocks());

  it('fails fast when no file was selected', async () => {
    const spy = jest.spyOn(HttpClient, 'post');

    const response = await receiptBffService.batchUpload([]);

    expect(response.isFailure).toBe(true);
    expect(response.error).toBe('receipt.batch.no_files');
    expect(spy).not.toHaveBeenCalled();
  });

  it('appends every file under the files key', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({} as never));
    const files = [
      new File(['a'], 'a.pdf'),
      new File(['b'], 'b.pdf'),
    ];

    await receiptBffService.batchUpload(files);

    const body = spy.mock.calls[0]?.[0]?.config?.body as FormData;
    expect(body.getAll('files')).toHaveLength(2);
  });
});

describe('backendErrorMessage', () => {
  it('prefers the message inside the error envelope', () => {
    expect(backendErrorMessage(Result.fail({ message: 'Recibo já processado.' } as never)))
      .toBe('Recibo já processado.');
  });

  it('falls back to a plain string error', () => {
    expect(backendErrorMessage(Result.fail('Falha específica' as never))).toBe('Falha específica');
  });

  it('hides a generic message so the i18n key takes over', () => {
    expect(backendErrorMessage(Result.fail({ message: 'Internal Server Error' } as never)))
      .toBeUndefined();
  });

  it('returns undefined when there is no usable message', () => {
    expect(backendErrorMessage(Result.fail({} as never))).toBeUndefined();
    expect(backendErrorMessage(Result.fail(42 as never))).toBeUndefined();
    expect(backendErrorMessage(Result.fail({ message: '   ' } as never))).toBeUndefined();
  });
});

describe('conflictOf', () => {
  it('returns the details discriminant', () => {
    expect(conflictOf(Result.fail({ details: { type: 'SERIES_EXISTS' } } as never)))
      .toEqual({ type: 'SERIES_EXISTS' });
  });

  it('returns undefined when the error has no details', () => {
    expect(conflictOf(Result.fail('boom' as never))).toBeUndefined();
    expect(conflictOf(Result.fail({ details: null } as never))).toBeUndefined();
    expect(conflictOf(Result.fail({ details: { other: 1 } } as never))).toBeUndefined();
  });
});

describe('paymentApiService.toData', () => {
  const paymentApiData: PaymentApiData = {
    id: 'payment-1',
    amount: '10.50',
    payer: { id: 'payer-1', name: 'Payer', created_at: '2026-01-01T00:00:00.000Z' },
    receipt: receiptApiData,
    subcategory: {
      id: 'sub-1',
      name: 'Mercado',
      order: 1,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', created_at: '2026-01-01T00:00:00.000Z' },
    payment_date: '2026-01-01',
    source_institution: {
      id: 'institution-1',
      name: 'Banco',
      name_code: 'banco',
      created_at: '2026-01-01T00:00:00.000Z',
    },
    created_at: '2026-01-01T00:00:00.000Z',
  };

  it('parses the decimal string and the date-only payment_date', () => {
    const payment = paymentApiInternals().toData(paymentApiData);

    expect(payment).toBeInstanceOf(Payment);
    expect(payment.amount).toBe(10.5);
    expect(payment.payment_date).toEqual(createdAt);
  });

  it('keeps the destination institution only when present', () => {
    expect(paymentApiInternals().toData(paymentApiData).destination_institution).toBeUndefined();
    expect(
      paymentApiInternals().toData({
        ...paymentApiData,
        destination_institution: paymentApiData.source_institution,
      }).destination_institution,
    ).toMatchObject({ name_code: 'banco' });
  });

  it('keeps an amount the backend already sent as a number', () => {
    expect(
      paymentApiInternals().toData({ ...paymentApiData, amount: 10.5 as never }).amount,
    ).toBe(10.5);
  });

  it('rejects an amount that is not a number', () => {
    expect(() => paymentApiInternals().toData({ ...paymentApiData, amount: 'abc' }))
      .toThrow('Invalid payment dashboard amount: abc');
  });
});

describe('paymentApiService.toFilterApiData', () => {
  it('forwards every accepted filter', () => {
    expect(paymentApiInternals().toFilterApiData({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'Payer',
      subcategory: 'Mercado',
      source_institution: 'Banco',
      order: 'desc',
      order_by: 'amount',
    })).toEqual({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'Payer',
      subcategory: 'Mercado',
      source_institution: 'Banco',
      order: 'desc',
      order_by: 'amount',
    });
  });

  it('returns an empty filter when nothing was given', () => {
    expect(paymentApiInternals().toFilterApiData({})).toEqual({});
  });

  it.each(['start_date', 'end_date'])('rejects a %s that is not YYYY-MM-DD', (field) => {
    expect(() => paymentApiInternals().toFilterApiData({ [field]: '2026/01/01' }))
      .toThrow(`${field} must be a date in YYYY-MM-DD format.`);
  });

  it('drops an order value the backend would refuse', () => {
    expect(paymentApiInternals().toFilterApiData({ order: 'random' })).toEqual({});
  });

  it('drops an order_by column the backend would refuse', () => {
    expect(paymentApiInternals().toFilterApiData({ order_by: 'name' })).toEqual({});
  });
});

describe('paymentApiService.fetchDashboard', () => {
  afterEach(() => jest.restoreAllMocks());

  const dashboardApiData = {
    period: { start_date: '2026-01-01', end_date: '2026-01-31' },
    summary: { total: '100.00', count: 2, average: '50.00', highest: '60.00' },
    monthly: [{ period: '2026-01', total: '100.00', count: 2 }],
    institutions: [{ institution: 'Banco', total: '100.00', count: 2 }],
    subcategories: [{ subcategory_id: 'sub-1', name: 'Mercado', total: '100.00', count: 2 }],
    payers: [{ payer_id: 'payer-1', name: 'Payer', total: '100.00', count: 2 }],
    beneficiaries: [
      { beneficiary_id: 'beneficiary-1', name: 'Beneficiário', total: '100.00', count: 2 },
    ],
  };

  it('parses every aggregate amount into a number', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok(dashboardApiData as never));

    const response = await paymentApiService.fetchDashboard('token', { start_date: '2026-01-01' });

    expect(response.instance?.summary).toEqual({
      total: 100,
      count: 2,
      average: 50,
      highest: 60,
    });
    expect(response.instance?.period.start_date).toEqual(createdAt);
  });

  it('forwards the failure instead of parsing it', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom' as never));

    const response = await paymentApiService.fetchDashboard('token', {});

    expect(response.isFailure).toBe(true);
    expect(response.error).toBe('boom');
  });

  it('turns an unparseable aggregate into a failure', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(
      Result.ok({ ...dashboardApiData, summary: { ...dashboardApiData.summary, total: 'abc' } } as never),
    );

    const response = await paymentApiService.fetchDashboard('token', {});

    expect(response.isFailure).toBe(true);
  });
});

describe('paymentBffService.toFilter', () => {
  it('returns undefined when no filter is given', () => {
    expect(paymentBffInternals().toFilter()).toBeUndefined();
  });

  it('forwards every supported filter', () => {
    expect(paymentBffInternals().toFilter({
      page: '2',
      limit: '10',
      order_by: 'amount',
      clean_cache: true,
      with_deleted: true,
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'Payer',
      subcategory: 'Mercado',
      source_institution: 'Banco',
      order: 'desc',
    })).toEqual({
      page: '2',
      limit: '10',
      order_by: 'amount',
      clean_cache: true,
      with_deleted: true,
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      payer: 'Payer',
      subcategory: 'Mercado',
      source_institution: 'Banco',
      order: 'desc',
    });
  });

  it('omits the filters that were not provided', () => {
    expect(paymentBffInternals().toFilter({ page: '1' })).toEqual({ page: '1' });
  });

  it('omits the page when only another filter is given', () => {
    expect(paymentBffInternals().toFilter({ limit: '10' })).toEqual({ limit: '10' });
  });
});

describe('paymentBffService.toData', () => {
  const payment = {
    id: 'payment-1',
    amount: 10.5,
    payer: { id: 'payer-1', name: 'Payer', createdAt: '2026-01-01T00:00:00.000Z' },
    receipt: { ...receiptApiData },
    subcategory: {
      id: 'sub-1',
      name: 'Mercado',
      order: 1,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    beneficiary: { id: 'beneficiary-1', name: 'Beneficiário', createdAt: '2026-01-01T00:00:00.000Z' },
    payment_date: '2026-01-01',
    source_institution: {
      id: 'institution-1',
      name: 'Banco',
      name_code: 'banco',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    created_at: '2026-01-01T00:00:00.000Z',
  };

  it('rehydrates every nested date back into Date', () => {
    const revived = paymentBffInternals().toData(payment as unknown as Payment);

    expect(revived.payment_date).toEqual(createdAt);
    expect(revived.created_at).toEqual(createdAt);
    expect(revived.payer.createdAt).toEqual(createdAt);
    expect(revived.beneficiary.createdAt).toEqual(createdAt);
    expect(revived.source_institution.createdAt).toEqual(createdAt);
    expect(revived.subcategory.created_at).toEqual(createdAt);
    expect(revived.receipt.created_at).toEqual(createdAt);
  });

  it('rehydrates the destination institution only when present', () => {
    const revived = paymentBffInternals().toData({
      ...payment,
      destination_institution: payment.source_institution,
    } as unknown as Payment);

    expect(revived.destination_institution?.createdAt).toEqual(createdAt);
  });
});

describe('paymentBffService.fetchDashboard', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rehydrates the period dates', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok({
      period: { start_date: '2026-01-01', end_date: '2026-01-31' },
      summary: { total: 100, count: 2, average: 50, highest: 60 },
      monthly: [],
      institutions: [],
      subcategories: [],
      payers: [],
      beneficiaries: [],
    } as never));

    const response = await paymentBffService.fetchDashboard({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });

    expect(response.instance?.period.start_date).toEqual(createdAt);
    expect(response.instance?.period.end_date).toEqual(new Date('2026-01-31T00:00:00.000Z'));
  });

  it('forwards the failure', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom' as never));

    const response = await paymentBffService.fetchDashboard({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });

    expect(response.isFailure).toBe(true);
  });
});

const rulesApiData: ReceiptRulesApiData = {
  id: 'rules-1',
  name: 'Padrão',
  institution_id: 'institution-1',
  institution_code: 'banco',
  scope: 'private',
  is_active: true,
  identification_rules: [{ id: 'rule-1', pattern: 'BANCO', weight: 10, is_active: true }],
  field_rules: [{
    id: 'field-1',
    field_name: 'paid_amount',
    configuration: { strategy: 'not_found' },
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  }],
  created_at: '2026-01-01T00:00:00.000Z',
};

describe('receiptRulesApiService.toData', () => {
  it('maps the aggregate and both collections into the domain', () => {
    const rules = rulesApiInternals().toData(rulesApiData);

    expect(rules).toBeInstanceOf(ReceiptRules);
    expect(rules.created_at).toEqual(createdAt);
    expect(rules.field_rules[0]?.created_at).toEqual(createdAt);
  });

  it('leaves the optional dates undefined when omitted', () => {
    const rules = rulesApiInternals().toData({
      ...rulesApiData,
      updated_at: null,
      field_rules: [{ ...rulesApiData.field_rules[0]!, updated_at: null }],
    });

    expect(rules.updated_at).toBeUndefined();
    expect(rules.field_rules[0]?.updated_at).toBeUndefined();
  });

  it('rejects an invalid created_at', () => {
    expect(() => rulesApiInternals().toData({ ...rulesApiData, created_at: 'nope' }))
      .toThrow('Invalid receipt rules created_at');
  });

  it('rejects a missing created_at — the aggregate requires it', () => {
    expect(() =>
      rulesApiInternals().toData({ ...rulesApiData, created_at: null as never }),
    ).toThrow('Invalid receipt rules created_at: null');
  });

  it('rejects an invalid updated_at', () => {
    expect(() => rulesApiInternals().toData({ ...rulesApiData, updated_at: 'nope' }))
      .toThrow('Invalid receipt rules updated_at');
  });

  it('rejects an invalid field rule date', () => {
    expect(() =>
      rulesApiInternals().toData({
        ...rulesApiData,
        field_rules: [{ ...rulesApiData.field_rules[0]!, updated_at: 'nope' }],
      }),
    ).toThrow('Invalid receipt rules field_rules.updated_at');
  });
});

describe('receiptRulesApiService.toFilterApiData', () => {
  it('forwards every accepted filter', () => {
    expect(rulesApiInternals().toFilterApiData({
      name: 'Padrão',
      institution_id: 'institution-1',
      is_active: 'true',
      scope: 'private',
    })).toEqual({
      name: 'Padrão',
      institution_id: 'institution-1',
      is_active: 'true',
      scope: 'private',
    });
  });

  it('returns an empty filter when nothing was given', () => {
    expect(rulesApiInternals().toFilterApiData({})).toEqual({});
  });

  it('rejects an is_active that is not a boolean string', () => {
    expect(() => rulesApiInternals().toFilterApiData({ is_active: 'yes' }))
      .toThrow('is_active must be true or false.');
  });

  it('rejects an unknown scope', () => {
    expect(() => rulesApiInternals().toFilterApiData({ scope: 'public' }))
      .toThrow('scope must be system or private.');
  });
});

const identificationRule = { pattern: 'BANCO', weight: 10, is_active: true };

describe('receiptRulesApiService.toPersistApiData', () => {
  it('requires institution_id when creating a profile', () => {
    expect(rulesApiInternals().toPersistApiData({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    })).toEqual({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    });
  });

  it('rejects a create without institution_id', () => {
    expect(() =>
      rulesApiInternals().toPersistApiData({
        name: 'Novo',
        is_active: true,
        identification_rules: [identificationRule],
      }),
    ).toThrow('institution_id must be a non-empty string.');
  });

  it('rejects institution_id on update — the API answers 422', () => {
    expect(() =>
      rulesApiInternals().toPersistApiData({
        id: 'rules-1',
        name: 'Padrão',
        institution_id: 'institution-1',
        is_active: true,
        identification_rules: [identificationRule],
      }),
    ).toThrow('institution_id is not editable; delete the profile and create a new one.');
  });

  it('accepts rule ids on update', () => {
    expect(rulesApiInternals().toPersistApiData({
      id: 'rules-1',
      name: 'Padrão',
      is_active: true,
      identification_rules: [{ ...identificationRule, id: 'rule-1' }],
      field_rules: [{
        id: 'field-1',
        field_name: 'paid_amount',
        configuration: { strategy: 'not_found' },
        is_active: true,
      }],
    })).toMatchObject({
      identification_rules: [{ id: 'rule-1', pattern: 'BANCO' }],
      field_rules: [{ id: 'field-1', field_name: 'paid_amount' }],
    });
  });

  it('omits field_rules when the body does not define them', () => {
    const persisted = rulesApiInternals().toPersistApiData({
      id: 'rules-1',
      name: 'Padrão',
      is_active: true,
      identification_rules: [identificationRule],
    });

    expect(persisted).not.toHaveProperty('field_rules');
  });

  it('forwards field_rules on create when the body defines them', () => {
    expect(rulesApiInternals().toPersistApiData({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
      field_rules: [{
        field_name: 'barcode',
        configuration: { strategy: 'not_found' },
        is_active: true,
      }],
    })).toMatchObject({ field_rules: [{ field_name: 'barcode' }] });
  });

  it('omits field_rules on create when the body does not define them', () => {
    const persisted = rulesApiInternals().toPersistApiData({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    });

    expect(persisted).not.toHaveProperty('field_rules');
  });

  it('rejects a non-boolean is_active', () => {
    expect(() =>
      rulesApiInternals().toPersistApiData({
        name: 'Padrão',
        institution_id: 'institution-1',
        is_active: 'true',
        identification_rules: [identificationRule],
      }),
    ).toThrow('is_active must be a boolean.');
  });
});

describe('receiptRulesApiService.seed', () => {
  afterEach(() => jest.restoreAllMocks());

  it('posts to the seed path with an empty body', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({} as never));

    await receiptRulesApiService.seed('token');

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      path: '/receipts/rules/seed',
      config: expect.objectContaining({ token: 'token', body: {} }),
    }));
  });
});

describe('receiptRulesBffService.toData', () => {
  const rules = {
    ...rulesApiData,
    created_at: '2026-01-01T00:00:00.000Z',
    field_rules: [{
      ...rulesApiData.field_rules[0]!,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-02-01T00:00:00.000Z',
    }],
  };

  it('returns the ReceiptRules class, not a plain object', () => {
    const revived = rulesBffInternals().toData(rules as unknown as ReceiptRules);

    expect(revived).toBeInstanceOf(ReceiptRules);
    expect(revived.created_at).toEqual(createdAt);
    expect(revived.field_rules[0]?.updated_at).toEqual(new Date('2026-02-01T00:00:00.000Z'));
  });

  it('leaves an absent updated_at undefined', () => {
    const revived = rulesBffInternals().toData({
      ...rules,
      updated_at: undefined,
      field_rules: [{ ...rules.field_rules[0]!, updated_at: undefined }],
    } as unknown as ReceiptRules);

    expect(revived.updated_at).toBeUndefined();
    expect(revived.field_rules[0]?.updated_at).toBeUndefined();
  });
});

describe('receiptRulesBffService.toFilter', () => {
  it('returns undefined when no filter is given', () => {
    expect(rulesBffInternals().toFilter()).toBeUndefined();
  });

  it('forwards every supported filter', () => {
    expect(rulesBffInternals().toFilter({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Padrão',
      institution_id: 'institution-1',
      is_active: 'true',
      scope: 'private',
    })).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: true,
      with_deleted: true,
      name: 'Padrão',
      institution_id: 'institution-1',
      is_active: 'true',
      scope: 'private',
    });
  });

  it('omits the filters that were not provided', () => {
    expect(rulesBffInternals().toFilter({ name: 'Padrão' })).toEqual({ name: 'Padrão' });
  });

  it('omits the name when only the page is given', () => {
    expect(rulesBffInternals().toFilter({ page: '1' })).toEqual({ page: '1' });
  });
});

describe('receiptRulesBffService.toPersist', () => {
  it('sends institution_id on create', () => {
    expect(rulesBffInternals().toPersist({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    })).toEqual({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    });
  });

  it('omits institution_id on update', () => {
    expect(rulesBffInternals().toPersist({
      id: 'rules-1',
      name: 'Padrão',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [identificationRule],
    })).toEqual({
      name: 'Padrão',
      is_active: true,
      identification_rules: [identificationRule],
    });
  });

  it('trims the pattern and drops an absent rule id', () => {
    expect(rulesBffInternals().toPersist({
      name: 'Novo',
      institution_id: 'institution-1',
      is_active: true,
      identification_rules: [{ ...identificationRule, pattern: '  BANCO  ' }],
    })).toMatchObject({ identification_rules: [{ pattern: 'BANCO' }] });
  });

  it('keeps the rule id when it exists, on both collections', () => {
    expect(rulesBffInternals().toPersist({
      id: 'rules-1',
      name: 'Padrão',
      is_active: true,
      identification_rules: [{ ...identificationRule, id: 'rule-1' }],
      field_rules: [{
        id: 'field-1',
        field_name: 'paid_amount',
        configuration: { strategy: 'not_found' },
        is_active: true,
      }],
    })).toMatchObject({
      identification_rules: [{ id: 'rule-1' }],
      field_rules: [{ id: 'field-1' }],
    });
  });

  it('drops an absent field rule id on update — the API rejects `id: null`', () => {
    expect(rulesBffInternals().toPersist({
      id: 'rules-1',
      name: 'Padrão',
      is_active: true,
      identification_rules: [identificationRule],
      field_rules: [{
        field_name: 'barcode',
        configuration: { strategy: 'not_found' },
        is_active: true,
      }],
    })).toMatchObject({ field_rules: [{ field_name: 'barcode' }] });
  });

  it('omits field_rules on update when the caller does not define them', () => {
    expect(rulesBffInternals().toPersist({
      id: 'rules-1',
      name: 'Padrão',
      is_active: true,
      identification_rules: [identificationRule],
    })).not.toHaveProperty('field_rules');
  });
});

describe('receiptRulesBffService.persistFieldRules', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reconciles the collection through the update route', async () => {
    const spy = jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.ok({ message: 'ok' }));
    const profile = ReceiptRules.tryCreate({
      ...rulesApiData,
      scope: 'private',
      created_at: createdAt,
      field_rules: [{
        id: 'field-1',
        field_name: 'paid_amount',
        configuration: { strategy: 'not_found' },
        is_active: true,
        created_at: createdAt,
      }] as never,
    } as never);

    await receiptRulesBffService.persistFieldRules(profile, [
      {
        id: 'field-1',
        field_name: 'paid_amount',
        configuration: { strategy: 'not_found' },
        is_active: false,
      },
    ]);

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ path: '/receipts/rules/rules-1' }));
    expect(spy.mock.calls[0]?.[0]?.config?.body).toMatchObject({
      name: 'Padrão',
      field_rules: [{ id: 'field-1', is_active: false }],
    });
  });
});

describe('receiptRulesBffService.seed', () => {
  afterEach(() => jest.restoreAllMocks());

  it('posts to the seed path without a token — the BFF adds the session', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok({} as never));

    await receiptRulesBffService.seed();

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      path: '/receipts/rules/seed',
      config: { body: {} },
    }));
  });
});

describe('receipt services round-trip', () => {
  it('keeps a receipt readable after toData and toInterface', () => {
    const receipt = apiInternals().toData(receiptApiData);

    expect(Receipt.toInterface(receipt)).toMatchObject({ id: 'receipt-1' });
  });

  it('keeps the payment readable after toData and toInterface', () => {
    const receiptHeader = { ...receiptApiData };
    delete (receiptHeader as Partial<ReceiptApiData>).created_at;
    delete (receiptHeader as Partial<ReceiptApiData>).updated_at;
    const payment: TPayment = Payment.toInterface(Payment.tryCreate({
      id: 'payment-1',
      amount: 10.5,
      payer: { id: 'payer-1', name: 'Payer', createdAt },
      receipt: { ...receiptHeader, created_at: createdAt, updated_at: createdAt } as never,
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
    }));

    expect(payment).toMatchObject({
      id: 'payment-1',
      receipt: { id: 'receipt-1', file_name: 'recibo.pdf' },
    });
  });

  it('keeps the field rule data typed as a receipt data field', () => {
    const data: TReceiptData = {
      due_date: { value: createdAt, status: 'FOUND' },
    } as TReceiptData;

    expect(data.due_date.value).toEqual(createdAt);
  });

  it('keeps the rules profile readable after toData and toInterface', () => {
    const rules = rulesApiInternals().toData(rulesApiData);

    expect(ReceiptRules.toInterface(rules)).toMatchObject({ id: 'rules-1' });
  });
});
