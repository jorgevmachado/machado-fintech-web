import { DateVO } from '@fintech/shared';

import { Receipt } from '../receipt/schemas';
import {
  reviveBeneficiary,
  reviveDateOnly,
  reviveDateTime,
  reviveInstitution,
  revivePayer,
  reviveReceipt,
  reviveRequiredDateTime,
  reviveSubcategory,
} from '../shared/revive';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const iso = '2026-01-01T00:00:00.000Z';

/**
 * O BFF devolve o domínio serializado: todo `Date` chega como string. Estes testes
 * cobrem a reidratação — inclusive o caminho idempotente, quando o valor já é `Date`
 * (o caso de um teste ou de uma chamada que não passou pela rede).
 */
describe('reviveDateOnly', () => {
  it('keeps a Date untouched', () => {
    expect(reviveDateOnly(createdAt)).toBe(createdAt);
  });

  it.each([undefined, null, ''])('returns undefined for %p', (value) => {
    expect(reviveDateOnly(value)).toBeUndefined();
  });

  it('truncates an ISO timestamp to its date part', () => {
    expect(reviveDateOnly(iso)).toEqual(createdAt);
  });
});

describe('reviveDateTime', () => {
  it('keeps a Date untouched', () => {
    expect(reviveDateTime(createdAt)).toBe(createdAt);
  });

  it.each([undefined, null, ''])('returns undefined for %p', (value) => {
    expect(reviveDateTime(value)).toBeUndefined();
  });

  it('parses a full ISO timestamp', () => {
    expect(reviveDateTime(iso)).toEqual(createdAt);
  });
});

describe('reviveRequiredDateTime', () => {
  it('parses the required timestamp', () => {
    expect(reviveRequiredDateTime(iso)).toEqual(createdAt);
  });
});

describe('revive das entidades aninhadas', () => {
  // O BFF entrega `Date` serializado como string; o tipo do domínio promete `Date`.
  // É exatamente essa diferença que o `revive` corrige, então o fixture força o cast.
  const nested = { createdAt: iso, updatedAt: iso, deletedAt: iso } as never;

  it('revives a payer', () => {
    expect(revivePayer({ id: 'payer-1', name: 'Payer', ...(nested as object) } as never)).toMatchObject({
      createdAt,
      updatedAt: createdAt,
      deletedAt: createdAt,
    });
  });

  it('revives a beneficiary', () => {
    expect(reviveBeneficiary({ id: 'beneficiary-1', name: 'Beneficiário', ...(nested as object) } as never))
      .toMatchObject({ createdAt, updatedAt: createdAt, deletedAt: createdAt });
  });

  it('revives an institution', () => {
    expect(
      reviveInstitution({
        id: 'institution-1',
        name: 'Banco',
        name_code: 'banco',
        ...(nested as object),
      } as never),
    ).toMatchObject({ createdAt, updatedAt: createdAt, deletedAt: createdAt });
  });

  it('revives a subcategory, which still uses created_at/updated_at', () => {
    expect(
      reviveSubcategory({
        id: 'sub-1',
        name: 'Mercado',
        order: 1,
        is_active: true,
        created_at: iso,
        updated_at: iso,
      } as never),
    ).toMatchObject({ created_at: createdAt, updated_at: createdAt });
  });

  it('leaves the optional timestamps undefined when the payload omits them', () => {
    expect(revivePayer({ id: 'payer-1', name: 'Payer', createdAt: iso } as never)).toMatchObject({
      createdAt,
      updatedAt: undefined,
      deletedAt: undefined,
    });
  });
});

describe('reviveReceipt', () => {
  function receiptPayload(overrides: Record<string, unknown> = {}) {
    return {
      id: 'receipt-1',
      status: 'PROCESSED',
      file_name: 'recibo.pdf',
      file_type: 'application/pdf',
      file_size: '1',
      created_at: iso,
      updated_at: iso,
      ...overrides,
    } as never;
  }

  it('revives the timestamps and both date fields of the extraction', () => {
    const revived = reviveReceipt(
      receiptPayload({
        data: {
          fine: { status: 'NOT_FOUND' },
          payer: { value: 'Payer', status: 'FOUND' },
          barcode: { status: 'NOT_FOUND' },
          due_date: { value: iso, status: 'FOUND' },
          discount: { status: 'NOT_FOUND' },
          category: { status: 'NOT_FOUND' },
          interest: { status: 'NOT_FOUND' },
          description: { status: 'NOT_FOUND' },
          paid_amount: { status: 'NOT_FOUND' },
          beneficiary: { status: 'NOT_FOUND' },
          payment_date: { value: iso, status: 'FOUND' },
          total_charges: { status: 'NOT_FOUND' },
          authentication: { status: 'NOT_FOUND' },
          transaction_id: { status: 'NOT_FOUND' },
          effective_payer: { status: 'NOT_FOUND' },
          document_amount: { status: 'NOT_FOUND' },
          source_institution: { status: 'NOT_FOUND' },
          destination_institution: { status: 'NOT_FOUND' },
        },
      }),
    );

    expect(revived.created_at).toEqual(createdAt);
    expect(revived.updated_at).toEqual(createdAt);
    expect(revived.data?.due_date).toEqual({ value: createdAt, status: 'FOUND' });
    expect(revived.data?.payment_date).toEqual({ value: createdAt, status: 'FOUND' });
  });

  it('keeps the extraction undefined when the payload has none', () => {
    expect(reviveReceipt(receiptPayload()).data).toBeUndefined();
  });

  it('produces a receipt the domain schema accepts', () => {
    const revived = reviveReceipt(
      receiptPayload({ data: undefined }),
    );

    expect(() => Receipt.tryCreate(revived)).not.toThrow();
  });
});

describe('DateVO', () => {
  it('round-trips the date-only format used by the wire', () => {
    expect(DateVO.format.dateStringToDate('2026-01-01')).toEqual(createdAt);
  });
});
