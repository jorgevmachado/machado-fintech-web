import { HttpClient, Result } from '@fintech/shared';

import { BaseBffService } from '../bff/service';

type Data = { id: string; name: string };
type Persist = { name: string };
type Filter = { name?: string };

class TestBffService extends BaseBffService<Data, Persist, Filter> {
  constructor() {
    super('resources');
  }

  public callToFilter(filters?: Filter) {
    return this.toFilter(filters);
  }

  public callToPersist(data: Persist) {
    return this.toPersist(data);
  }
}

const service = new TestBffService();
const item: Data = { id: '1', name: 'Registro' };

describe('BaseBffService defaults', () => {
  it('returns undefined from toFilter when no filters are given', () => {
    expect(service.callToFilter()).toBeUndefined();
  });

  it('copies the filters when they are given', () => {
    expect(service.callToFilter({ name: 'x' })).toEqual({ name: 'x' });
  });

  it('copies the payload in toPersist', () => {
    expect(service.callToPersist({ name: 'x' })).toEqual({ name: 'x' });
  });
});

describe('BaseBffService HTTP contract', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists through the local /api base URL', async () => {
    const spy = jest
      .spyOn(HttpClient, 'get')
      .mockResolvedValue(Result.ok({ items: [item], meta: {} }));

    const result = await service.fetchList({ name: 'x' });

    expect(spy).toHaveBeenCalledWith({
      path: '/resources',
      baseUrl: '/api',
      config: { params: { name: 'x' } },
    });
    expect(result.isOk).toBe(true);
  });

  it('omits the params when no filter is given', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok([]));

    await service.fetchList();

    expect(spy).toHaveBeenCalledWith({
      path: '/resources',
      baseUrl: '/api',
      config: { params: undefined },
    });
  });

  it('fetches an item by identifier', async () => {
    const spy = jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.ok(item));

    const result = await service.fetchItem('1');

    expect(spy).toHaveBeenCalledWith({ path: '/resources/1', baseUrl: '/api' });
    expect(result.instance).toEqual(item);
  });

  it('creates with the persisted payload', async () => {
    const spy = jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.ok(item));

    await service.create({ name: 'Novo' });

    expect(spy).toHaveBeenCalledWith({
      path: '/resources',
      baseUrl: '/api',
      config: { body: { name: 'Novo' } },
    });
  });

  it('updates by identifier with the persisted payload', async () => {
    const spy = jest
      .spyOn(HttpClient, 'put')
      .mockResolvedValue(Result.ok({ message: 'ok' }));

    const result = await service.update('1', { name: 'Editado' });

    expect(spy).toHaveBeenCalledWith({
      path: '/resources/1',
      baseUrl: '/api',
      config: { body: { name: 'Editado' } },
    });
    expect(result.instance).toEqual({ message: 'ok' });
  });

  it('deletes by identifier', async () => {
    const spy = jest
      .spyOn(HttpClient, 'remove')
      .mockResolvedValue(Result.ok({ message: 'ok' }));

    const result = await service.delete('1');

    expect(spy).toHaveBeenCalledWith({ path: '/resources/1', baseUrl: '/api' });
    expect(result.instance).toEqual({ message: 'ok' });
  });

  it('propagates a failed response', async () => {
    jest.spyOn(HttpClient, 'remove').mockResolvedValue(Result.fail('boom'));

    const result = await service.delete('1');

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('boom');
  });

  it('propagates the failure of a listing', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('list boom'));

    const result = await service.fetchList();

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('list boom');
  });

  it('propagates the failure of an item fetch', async () => {
    jest.spyOn(HttpClient, 'get').mockResolvedValue(Result.fail('item boom'));

    const result = await service.fetchItem('1');

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('item boom');
  });

  it('propagates the failure of a creation', async () => {
    jest.spyOn(HttpClient, 'post').mockResolvedValue(Result.fail('create boom'));

    const result = await service.create({ name: 'Novo' });

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('create boom');
  });
});