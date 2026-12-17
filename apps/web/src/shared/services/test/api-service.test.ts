import { HttpClient, Result } from '@fintech/shared';

import { BaseApiService } from '../api/service';
import { ServiceValidationError } from '../api/error';

type ApiData = { id: string; snake_case: string };
type Data = { id: string; snakeCase: string };

/** Implementação mínima para exercitar o comportamento do serviço base. */
class TestApiService extends BaseApiService<ApiData, Data, Record<string, unknown>> {
  constructor() {
    super('resources');
  }

  /** Expõe os helpers protegidos para o teste. */
  public callToData(data: ApiData): Data {
    return this.toData(data);
  }

  public callToDataList(list: Array<ApiData> | { items: Array<ApiData>; meta: unknown }) {
    return this.toDataList(list as never);
  }

  /** `fields` sem valor aciona o default `[]` do serviço base. */
  public callParse(searchParams: URLSearchParams, fields?: ReadonlyArray<string>) {
    return fields === undefined
      ? this.parseResourceFilterQuery(searchParams)
      : this.parseResourceFilterQuery(searchParams, fields);
  }

  public callMapEmptyStrings<T extends object>(data: T) {
    return this.mapEmptyStringsToNull(data);
  }

  /** `options` sem valor aciona o default `{}` do serviço base. */
  public callOptionalString(
    body: Record<string, unknown>,
    field: string,
    options?: { preserveEmpty?: boolean },
  ) {
    return options === undefined
      ? this.optionalString(body, field)
      : this.optionalString(body, field, options);
  }

  public callRequiredString(body: Record<string, unknown>, field: string) {
    return this.requiredString(body, field);
  }

  public callGetBaseFilters(params: Record<string, string>) {
    return this.getBaseFilters(params);
  }

  public callGetFilterField(params: Record<string, string>, field: string) {
    return this.getFilterField(params, field);
  }

  public callToPersist(body: Record<string, unknown>) {
    return this.toPersistApiData(body);
  }
}

const service = new TestApiService();
const apiData: ApiData = { id: '1', snake_case: 'valor' };

describe('BaseApiService defaults', () => {
  it('maps a single resource through toData', () => {
    expect(service.callToData(apiData)).toEqual(apiData);
  });

  it('maps a plain array through toDataList', () => {
    expect(service.callToDataList([apiData])).toEqual([apiData]);
  });

  it('maps a paginated response through toDataList keeping the meta', () => {
    const meta = { current_page: 1 };

    expect(service.callToDataList({ items: [apiData], meta })).toEqual({
      items: [apiData],
      meta,
    });
  });

  it('returns the body unchanged from the default toPersistApiData', () => {
    expect(service.callToPersist({ name: 'x' })).toEqual({ name: 'x' });
  });
});

describe('BaseApiService.parseResourceFilterQuery', () => {
  it('accepts the base query parameters', () => {
    const params = new URLSearchParams({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: 'true',
      with_deleted: 'false',
    });

    expect(service.callParse(params)).toEqual({
      page: '2',
      limit: '10',
      order_by: 'name',
      clean_cache: 'true',
      with_deleted: 'false',
    });
  });

  it('accepts resource-specific fields when they are allowed', () => {
    const params = new URLSearchParams({ name: 'Conta' });

    expect(service.callParse(params, ['name'])).toEqual({ name: 'Conta' });
  });

  it('rejects a field that is not in the allowlist', () => {
    const params = new URLSearchParams({ name: 'Conta' });

    expect(() => service.callParse(params)).toThrow(ServiceValidationError);
    expect(() => service.callParse(params)).toThrow('Unsupported query parameter: name.');
  });

  it('rejects a repeated field', () => {
    const params = new URLSearchParams('page=1&page=2');

    expect(() => service.callParse(params)).toThrow('page must not be repeated.');
  });

  it.each(['0', '-1', '1.5', 'abc'])('rejects an invalid page (%s)', (page) => {
    expect(() => service.callParse(new URLSearchParams({ page }))).toThrow(
      'page must be a positive integer.',
    );
  });

  it.each(['0', '-1', 'x'])('rejects an invalid limit (%s)', (limit) => {
    expect(() => service.callParse(new URLSearchParams({ limit }))).toThrow(
      'limit must be a positive integer.',
    );
  });

  it('rejects a page beyond the safe integer range', () => {
    expect(() =>
      service.callParse(new URLSearchParams({ page: '99999999999999999999' })),
    ).toThrow('page must be a positive integer.');
  });

  it.each(['clean_cache', 'with_deleted'])('rejects a non-boolean %s', (field) => {
    expect(() => service.callParse(new URLSearchParams({ [field]: 'yes' }))).toThrow(
      `${field} must be true or false.`,
    );
  });

  it('returns an empty object for an empty query', () => {
    expect(service.callParse(new URLSearchParams())).toEqual({});
  });
});

describe('BaseApiService field helpers', () => {
  it('maps empty strings to null and keeps the other values', () => {
    expect(service.callMapEmptyStrings({ a: '', b: 'x', c: 0 })).toEqual({
      a: null,
      b: 'x',
      c: 0,
    });
  });

  it('returns undefined for an absent or null optional string', () => {
    expect(service.callOptionalString({}, 'field')).toBeUndefined();
    expect(service.callOptionalString({ field: null }, 'field')).toBeUndefined();
  });

  it('returns undefined for a blank optional string', () => {
    expect(service.callOptionalString({ field: '   ' }, 'field')).toBeUndefined();
  });

  it('keeps a blank optional string when preserveEmpty is set', () => {
    expect(service.callOptionalString({ field: '' }, 'field', { preserveEmpty: true })).toBe('');
  });

  it('rejects an optional value that is not a string', () => {
    expect(() => service.callOptionalString({ field: 42 }, 'field')).toThrow(
      'field must be a string.',
    );
  });

  it('returns a valid required string', () => {
    expect(service.callRequiredString({ field: 'x' }, 'field')).toBe('x');
  });

  it.each([[{}], [{ field: '   ' }], [{ field: 42 }]])(
    'rejects a missing, blank or non-string required value',
    (body) => {
      expect(() => service.callRequiredString(body as Record<string, unknown>, 'field')).toThrow(
        'field must be a non-empty string.',
      );
    },
  );

  it('reads a filter field and returns undefined when it is absent', () => {
    expect(service.callGetFilterField({ name: 'x' }, 'name')).toBe('x');
    expect(service.callGetFilterField({}, 'name')).toBeUndefined();
  });
});

describe('BaseApiService.getBaseFilters', () => {
  it('maps the boolean filters', () => {
    expect(
      service.callGetBaseFilters({ clean_cache: 'true', with_deleted: 'false' }),
    ).toEqual({ clean_cache: true, with_deleted: false });
  });

  it('defaults the limit to 12 when only the page is given', () => {
    expect(service.callGetBaseFilters({ page: '2' })).toEqual({ page: '2', limit: '12' });
  });

  it('keeps an explicit limit', () => {
    expect(service.callGetBaseFilters({ page: '2', limit: '25' })).toEqual({
      page: '2',
      limit: '25',
    });
  });

  it('keeps the limit alone when there is no page', () => {
    expect(service.callGetBaseFilters({ limit: '25' })).toEqual({ limit: '25' });
  });

  it('returns an empty object when there are no filters', () => {
    expect(service.callGetBaseFilters({})).toEqual({});
  });
});

describe('BaseApiService HTTP contract', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists the resources with the mapped filters', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([apiData]));

    const result = await service.fetchList('token', new URLSearchParams({ page: '2' }));

    expect(spy).toHaveBeenCalledWith({
      path: '/resources',
      baseUrl: expect.any(String),
      config: { params: { page: '2', limit: '12' }, token: 'token' },
    });
    expect(result.instance).toEqual([apiData]);
  });

  it('propagates a failed list response', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    const result = await service.fetchList('token', new URLSearchParams());

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('boom');
  });

  it('fetches a single resource by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok(apiData));

    const result = await service.fetchItem('token', '1');

    expect(spy).toHaveBeenCalledWith({
      path: '/resources/1',
      baseUrl: expect.any(String),
      config: { token: 'token' },
    });
    expect(result.instance).toEqual(apiData);
  });

  it('propagates a failed item response', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('boom'));

    expect((await service.fetchItem('token', '1')).isFailure).toBe(true);
  });

  it('creates with empty strings mapped to null', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok(apiData));

    await service.create('token', { name: 'x', optional: '' });

    expect(spy).toHaveBeenCalledWith({
      path: '/resources',
      baseUrl: expect.any(String),
      config: { token: 'token', body: { name: 'x', optional: null } },
    });
  });

  it('propagates a failed create', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.fail('boom'));

    expect((await service.create('token', {})).isFailure).toBe(true);
  });

  it('updates the resource by identifier', async () => {
    const spy = jest
      .spyOn(HttpClient, 'put')
      .mockResolvedValue(Result.ok({ message: 'ok' }));

    const result = await service.update('token', '1', { name: 'x' });

    expect(spy).toHaveBeenCalledWith({
      path: '/resources/1',
      baseUrl: expect.any(String),
      config: { token: 'token', body: { name: 'x' } },
    });
    expect(result.instance).toEqual({ message: 'ok' });
  });

  it('propagates a failed update', async () => {
    jest.spyOn(HttpClient, 'put').mockResolvedValue(Result.fail('boom'));

    expect((await service.update('token', '1', {})).isFailure).toBe(true);
  });

  it('deletes the resource by identifier', async () => {
    const spy = jest
      .spyOn(HttpClient, 'remove')
      .mockResolvedValue(Result.ok({ message: 'ok' }));

    const result = await service.delete('token', '1');

    expect(spy).toHaveBeenCalledWith({
      path: '/resources/1',
      baseUrl: expect.any(String),
      config: { token: 'token' },
    });
    expect(result.instance).toEqual({ message: 'ok' });
  });

  it('propagates a failed delete', async () => {
    jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.fail('boom'));

    expect((await service.delete('token', '1')).isFailure).toBe(true);
  });
});