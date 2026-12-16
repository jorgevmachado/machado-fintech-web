import { UserInfo } from '../UserInfo';

const lastAuthenticationAt = new Date('2024-06-01T12:34:56.000Z');

const userInfoProps = {
  total: 10,
  totalSuccess: 7,
  totalFailures: 3,
  failedAttempts: 2,
};

describe('UserInfo schema', () => {
  it('creates the info with every field', () => {
    const info = UserInfo.tryCreate({ ...userInfoProps, lastAuthenticationAt });

    expect(info).toMatchObject({
      total: 10,
      totalSuccess: 7,
      totalFailures: 3,
      failedAttempts: 2,
      lastAuthenticationAt,
    });
  });

  it('accepts a missing last authentication date', () => {
    expect(UserInfo.tryCreate(userInfoProps).lastAuthenticationAt).toBeUndefined();
  });

  it('rejects an invalid last authentication date', () => {
    expect(() =>
      UserInfo.tryCreate({ ...userInfoProps, lastAuthenticationAt: new Date('invalid') }),
    ).toThrow('Invalid last_authentication_at');
  });

  it('converts the entity back into a plain object', () => {
    const info = UserInfo.tryCreate({ ...userInfoProps, lastAuthenticationAt });

    expect(UserInfo.toInterface(info)).toEqual({
      ...userInfoProps,
      lastAuthenticationAt,
    });
  });
});