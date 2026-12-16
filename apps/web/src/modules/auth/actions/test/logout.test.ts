import { logoutAction } from '../logout';

import { clearAuthCookie } from '../../session';

jest.mock('../../session', () => ({
  clearAuthCookie: jest.fn(),
}));

describe('Auth logout action', () => {
  afterEach(() => {
    jest.resetAllMocks();
  });

  it('clears the auth cookie when logging out', async () => {
    await logoutAction();

    expect(clearAuthCookie).toHaveBeenCalledTimes(1);
  });
});