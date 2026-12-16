import { HttpClient ,Result ,type TCrudList } from '@fintech/shared';

export class BaseBffService<TData, TPersist, TFilter> {
  protected readonly baseUrl: string = '/api';
  protected readonly path: string;

  constructor(path: string) {
    this.path = path;
  }

  protected toFilter(filters?: TFilter): Record<string, unknown> | undefined {
    if(!filters) {
      return undefined;
    }
    return { ...filters } as Record<string, unknown>;
  }

  protected toPersist(data: TPersist): Record<string, unknown> {
    return { ...data } as Record<string, unknown>;
  }

  /**
   * A rota `/api` devolve a interface de domínio serializada em JSON, não o
   * payload cru da API. Quem precisa de `Date` no cliente sobrescreve este
   * método para reidratar; o default é identidade.
   */
  protected toData(data: TData): TData {
    return data;
  }

  protected toDataList(result: TCrudList<TData>): TCrudList<TData> {
    if(Array.isArray(result)) {
      return result.map((item) => this.toData(item));
    }
    return {
      ...result,
      items: result.items.map((item) => this.toData(item)),
    };
  }

  public async fetchList(filters?: TFilter): Promise<Result<TCrudList<TData>>> {
    const response = await HttpClient.get<TCrudList<TData>>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: {
        params: this.toFilter(filters),
      }
    })
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toDataList(response.instance));
  }

  public async fetchItem(identifier: string): Promise<Result<TData>> {
    const response = await HttpClient.get<TData>({
      path: `/${this.path}/${identifier}`,
      baseUrl: this.baseUrl,
    });
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async create(data: TPersist): Promise<Result<TData>> {
    const response = await HttpClient.post<TData>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: { body: this.toPersist(data) }
    });
    if(response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => this.toData(response.instance));
  }

  public async update(identifier: string, data: TPersist): Promise<Result<{ message: string }>> {
    return HttpClient.put<{ message: string }>({
      path: `/${this.path}/${identifier}`,
      baseUrl: this.baseUrl,
      config: { body: this.toPersist(data) }
    });
  }

  public async delete(id: string): Promise<Result<{message: string}>> {
    return HttpClient.remove<{message: string}>({
      path: `/${this.path}/${id}`,
      baseUrl: this.baseUrl,
    });
  }
}