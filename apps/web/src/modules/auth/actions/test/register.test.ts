import { HttpClient, Result } from '@fintech/shared';

import { registerAction } from '../register';

describe('Auth register action', () => {
  const post = jest.spyOn(HttpClient, 'post');
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('registers a user and returns the result message', async () => {
    post.mockResolvedValueOnce(Result.ok({ id: 'user-1' }));

    await expect(registerAction({ email: 'user@example.com' })).resolves.toEqual({
      status: 'success',
      message: 'auth.register.messages.success',
    });
    expect(post).toHaveBeenCalledWith({
      path: '/auth/register',
      baseUrl: expect.any(String),
      config: { body: { email: 'user@example.com' } },
    });
  });

  it('returns an error when registration fails or throws', async () => {
    post
    .mockResolvedValueOnce(Result.fail('Invalid registration'))
    .mockRejectedValueOnce(new Error('Network failure'));

    await expect(registerAction({})).resolves.toEqual({
      status: 'error',
      message: 'auth.register.messages.error',
    });
    await expect(registerAction({})).resolves.toEqual({
      status: 'error',
      message: 'auth.register.messages.error',
    });
    expect(consoleError).toHaveBeenCalledWith(
      'registerAction error:',
      expect.any(Error),
    );
  });
});