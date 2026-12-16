import { redirect } from 'next/navigation';

import { HttpClient, Result } from '@fintech/shared';
import { loginAction } from '../login';

import { setAuthCookie } from '../../session';

jest.mock('../../session', () => ({
  setAuthCookie: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  redirect: jest.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
}));

describe('Auth login action', () => {
  const post = jest.spyOn(HttpClient, 'post');
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  
  afterEach(() => {
    jest.resetAllMocks();
  });

  it('sets the session cookie and redirects after a successful login', async () => {
    post.mockResolvedValueOnce(Result.ok({ access_token: 'access-token' }));

    await expect(loginAction({ email: 'user@example.com', password: 'secret' }))
    .rejects.toThrow('NEXT_REDIRECT');

    expect(post).toHaveBeenCalledWith({
      path: '/auth/login',
      baseUrl: expect.any(String),
      config: {
        body: { email: 'user@example.com', password: 'secret' },
      },
    });
    expect(setAuthCookie).toHaveBeenCalledWith('access-token');
    expect(redirect).toHaveBeenCalledWith('/home');
  });

  it('returns the success result when the redirect adapter resolves', async () => {
    post.mockResolvedValueOnce(Result.ok({ access_token: 'access-token' }));
    jest.mocked(redirect).mockImplementationOnce(() => undefined as never);

    await expect(loginAction({ email: 'user@example.com', password: 'secret' }))
    .resolves.toEqual({
      status: 'success',
      message: 'auth.login.messages.success',
    });
  });

  it('returns an error when login fails', async () => {
    post.mockResolvedValueOnce(Result.fail('Unauthorized'));

    await expect(loginAction({ email: 'user@example.com', password: 'wrong' }))
    .resolves.toEqual({
      status: 'error',
      message: 'auth.login.messages.error',
    });

    expect(setAuthCookie).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('returns an error when the login request throws', async () => {
    post.mockRejectedValueOnce(new Error('Network failure'));

    await expect(loginAction({})).resolves.toEqual({
      status: 'error',
      message: 'auth.login.messages.error',
    });
    expect(consoleError).toHaveBeenCalledWith(
      'loginAction error:',
      expect.any(Error),
    );
  });
});