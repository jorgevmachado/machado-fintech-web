import { TBaseFilter } from '@fintech/ui';

import { ServiceValidationError } from './error';
import { HttpClient ,Result ,TCrudList } from '@fintech/shared';

export type TEmptyStringsToNull<T extends object> = {
  [K in keyof T]: Exclude<T[K], ''> | ('' extends T[K] ? null : never);
};

export abstract class BaseApiService<TApiData, TData, TPersist> {
  protected readonly baseUrl: string = process.env.API_BASE_URL ?? 'http://localhost:8000';
  protected readonly path: string;

  /**
   * Campos de filtro que este recurso aceita por query string, além dos
   * genéricos (`page`, `limit`, …). Sem isso o parser recusa qualquer `?name=`.
   */
  protected readonly filterFields: ReadonlyArray<string> = [];

  protected constructor(path: string) {
    this.path = path;
  }

  protected toData(result: TApiData): TData {
    return result as unknown as TData;
  }

  protected toDataList(result: TCrudList<TApiData>): TCrudList<TData> {
    if(Array.isArray(result)) {
      return result.map((item) => this.toData(item));
    }
    return {
      ...result,
      items: result.items.map((item) => this.toData(item)),
    }
  }

  protected parseResourceFilterQuery(
    searchParams: URLSearchParams ,
    resourceFields: ReadonlyArray<string> = []): Record<string ,string> {
    const allowedFields = new Set([
      'page' ,
      'limit' ,
      'order_by' ,
      'clean_cache' ,
      'with_deleted' ,
      ...resourceFields ,
    ]);
    const params: Record<string ,string> = {};

    searchParams.forEach((value ,field) => {
      if (!allowedFields.has(field)) {
        throw new ServiceValidationError(`Unsupported query parameter: ${ field }.`);
      }
      if (Object.hasOwn(params ,field)) {
        throw new ServiceValidationError(`${ field } must not be repeated.`);
      }
      params[field] = value;
    });

    ['page' ,'limit'].forEach((field) => {
      const value = params[field];
      if (value !== undefined &&
        (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))) {
        throw new ServiceValidationError(`${ field } must be a positive integer.`);
      }
    });
    ['clean_cache' ,'with_deleted'].forEach((field) => {
      const value = params[field];
      if (value !== undefined && value !== 'true' && value !== 'false') {
        throw new ServiceValidationError(`${ field } must be true or false.`);
      }
    });

    return params;
  }

  protected mapEmptyStringsToNull<T extends object>(data: T): TEmptyStringsToNull<T> {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, value === '' ? null : value]),
    ) as TEmptyStringsToNull<T>;
  }

  protected optionalString(
    body: Record<string, unknown>,
    field: string,
    options: { preserveEmpty?: boolean } = {},
  ): string | undefined {
    const value = body[field];
    if (value === undefined || value === null) {
      return undefined;
    }

    if (typeof value !== 'string') {
      throw new ServiceValidationError(`${field} must be a string.`);
    }

    if (!options.preserveEmpty && !value.trim()) {
      return undefined;
    }

    return value;
  }

  /**
   * Diferente de `optionalString`, preserva `null`: em `PUT` com `partial=True`
   * uma chave omitida mantém o valor antigo no backend, então só o `null`
   * explícito apaga o campo. `''` é normalizado para `null` porque é o que o
   * `Form` entrega quando o usuário limpa um campo.
   */
  protected nullableString(
    body: Record<string, unknown>,
    field: string,
  ): string | null | undefined {
    const value = body[field];
    if (value === undefined) {
      return undefined;
    }
    if (value === null || value === '') {
      return null;
    }
    if (typeof value !== 'string') {
      throw new ServiceValidationError(`${field} must be a string.`);
    }

    return value;
  }

  protected requiredString(body: Record<string, unknown>, field: string): string {
    const value = body[field];
    if (typeof value !== 'string' || !value.trim()) {
      throw new ServiceValidationError(`${field} must be a non-empty string.`);
    }
    return value;
  }

  protected getFilterField(data: Record<string, string>, field: string): string | undefined {
    const value = data[field];
    if(value === undefined || value === null) {
      return undefined;
    }

    return value;

  }

  protected getBaseFilters(params: Record<string, string>): Partial<TBaseFilter> {
    const clean_cache = this.getFilterField(params, 'clean_cache');
    const with_deleted = this.getFilterField(params, 'with_deleted');
    const page = this.getFilterField(params, 'page');
    const limit = this.getFilterField(params, 'limit');

    const filters: Partial<TBaseFilter> = {
      ...(clean_cache ? { clean_cache: clean_cache === 'true' } : {}),
      ...(with_deleted ? { with_deleted: with_deleted === 'true' } : {}),
    }

    if(page) {
      filters.page = page;
      filters.limit = !limit ? '12' : limit;
    }

    if(limit) {
      filters.limit = limit;
    }

    return filters
  }

  protected toFilterApiData(params: Record<string, string>): Record<string, unknown> {
    const baseFilters = this.getBaseFilters(params);
    return {
      ...baseFilters,
    } as Record<string, unknown>;
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): TPersist {
    return body as unknown as TPersist;
  }

  public async fetchList(
    token: string,
    searchParams: URLSearchParams ,
  ): Promise<Result<TCrudList<TData>>> {
    const params = this.parseResourceFilterQuery(searchParams, this.filterFields);
    const response = await HttpClient.get<TCrudList<TApiData>>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: {
        params: this.toFilterApiData(params),
        token
      }
    })
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toDataList(response.instance));
  }

  public async fetchItem(
    token: string,
    identifier: string,
  ): Promise<Result<TData>> {

    const response = await HttpClient.get<TApiData>({
      path: `/${this.path}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { token }
    })
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async create(
    token: string,
    data: Record<string, unknown>
  ): Promise<Result<TData>> {
    const cleanData = this.mapEmptyStringsToNull(data);
    const body = this.toPersistApiData(cleanData);
    const response =  await HttpClient.post<TApiData, TPersist>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: { token, body }
    });
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async update(
    token: string,
    identifier: string,
    data: Record<string, unknown>
  ): Promise<Result<{ message: string }>> {
    const cleanData = this.mapEmptyStringsToNull(data);
    const body = this.toPersistApiData(cleanData);
    const response =  await HttpClient.put<{ message: string}, TPersist>({
      path: `/${this.path}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { token, body }
    });
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => response.instance);
  }

  public async delete(
    token: string,
    identifier: string,
  ): Promise<Result<{ message: string }>> {
    const response =  await HttpClient.remove<{ message: string}>({
      path: `/${this.path}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { token }
    });
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => response.instance);
  }
}