import { HttpClient, Result, Token } from '@fintech/shared';

import { getAuthenticatedUser, getAuthenticatedUserBootstrap } from '../session';
import { User } from '../../schemas';

/** Formato devolvido por `GET /auth/me`, ainda em snake_case. */
type UserApiData = {
  id: string;
  role: 'USER' | 'ADMIN';
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  username: string;
  info?: {
    total: number;
    total_success: number;
    total_failures: number;
    failed_attempts: number;
    last_authentication_at?: string;
  };
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
};

const userApiData: UserApiData = {
  id: 'user-1',
  role: 'USER',
  name: 'Example',
  email: 'user@example.com',
  status: 'ACTIVE',
  username: 'example',
  created_at: '2026-01-01T00:00:00Z',
};

describe('authenticated user server helpers', () => {
  const get = jest.spyOn(HttpClient, 'get');

  afterEach(() => jest.resetAllMocks());

  it('does not request the current user without a token', async () => {
    await expect(getAuthenticatedUser()).resolves.toBeUndefined();
    expect(get).not.toHaveBeenCalled();
  });

  it('requests the current user and returns the domain entity', async () => {
    get.mockResolvedValueOnce(Result.ok(userApiData));

    const user = await getAuthenticatedUser('access-token');

    expect(user).toBeInstanceOf(User);
    expect(user?.name).toBe('Example');
    expect(get).toHaveBeenCalledWith({
      path: '/auth/me',
      baseUrl: expect.any(String),
      config: { token: 'access-token' },
    });
  });

  it('maps the nested user info from the API into the domain', async () => {
    get.mockResolvedValueOnce(
      Result.ok({
        ...userApiData,
        info: {
          total: 10,
          total_success: 7,
          total_failures: 3,
          failed_attempts: 2,
          last_authentication_at: '2024-06-01T12:34:56Z',
        },
      }),
    );

    const user = await getAuthenticatedUser('access-token');

    expect(user?.info).toMatchObject({
      total: 10,
      totalSuccess: 7,
      totalFailures: 3,
      failedAttempts: 2,
      lastAuthenticationAt: new Date('2024-06-01T12:34:56.000Z'),
    });
  });

  it('returns undefined when the current-user request fails or has no data', async () => {
    get
      .mockResolvedValueOnce(Result.fail('Unauthorized'))
      .mockResolvedValueOnce(Result.ok(undefined));

    await expect(getAuthenticatedUser('access-token')).resolves.toBeUndefined();
    await expect(getAuthenticatedUser('access-token')).resolves.toBeUndefined();
  });

  it('skips bootstrap when unauthenticated or when the token is invalid', async () => {
    await expect(getAuthenticatedUserBootstrap(false, 'invalid')).resolves.toEqual({
      initialUser: undefined,
      tokenExpiresAt: undefined,
    });
    await expect(getAuthenticatedUserBootstrap(true, 'invalid')).resolves.toEqual({
      initialUser: undefined,
      tokenExpiresAt: undefined,
    });
    expect(get).not.toHaveBeenCalled();
  });

  it('returns expiration metadata without requesting an expired session', async () => {
    const token = Token.generate({ seconds: -1, signature: 'signature' });

    const bootstrap = await getAuthenticatedUserBootstrap(true, token);

    expect(bootstrap.initialUser).toBeUndefined();
    expect(bootstrap.tokenExpiresAt).toBeLessThanOrEqual(Date.now());
    expect(get).not.toHaveBeenCalled();
  });

  /**
   * O root layout repassa `initialUser` a um Client Component; devolver a classe
   * `User` aqui quebra a serialização do React Flight ("Only plain objects…").
   * Este teste fixa o contrato: objeto literal plano em camelCase, com `Date`
   * preservado, e nunca uma instância de `User`.
   */
  it('leaves initialUser undefined when the current-user request fails during bootstrap', async () => {
    const token = Token.generate({ seconds: 60, signature: 'signature' });
    get.mockResolvedValueOnce(Result.fail('Unauthorized'));

    const bootstrap = await getAuthenticatedUserBootstrap(true, token);

    expect(bootstrap.initialUser).toBeUndefined();
    expect(bootstrap.tokenExpiresAt).toEqual(expect.any(Number));
  });

  it('returns the user as a plain interface object for the client boundary', async () => {
    const token = Token.generate({ seconds: 60, signature: 'signature' });
    get.mockResolvedValueOnce(Result.ok(userApiData));

    const bootstrap = await getAuthenticatedUserBootstrap(true, token);

    expect(bootstrap.initialUser).not.toBeInstanceOf(User);
    expect(Object.getPrototypeOf(bootstrap.initialUser)).toBe(Object.prototype);
    expect(bootstrap.initialUser).toEqual({
      id: 'user-1',
      role: 'USER',
      name: 'Example',
      info: undefined,
      email: 'user@example.com',
      status: 'ACTIVE',
      username: 'example',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: undefined,
      deletedAt: undefined,
    });
    expect(bootstrap.tokenExpiresAt).toEqual(expect.any(Number));
  });
});