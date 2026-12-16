import { User, UserInfo } from '..';
import { UserRoleMap, UserStatusMap } from '../enum';

const createdAt = new Date('2023-01-01T00:00:00.000Z');

function userProps(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-123',
    role: UserRoleMap.ADMIN,
    name: 'John Doe',
    email: 'mail@mail.com',
    status: UserStatusMap.ACTIVE,
    username: 'user-123',
    createdAt,
    ...overrides,
  };
}

describe('User schema', () => {
  it('creates a user with every field', () => {
    const updatedAt = new Date('2023-01-02T00:00:00.000Z');
    const user = User.tryCreate(userProps({ updatedAt }));

    expect(user).toMatchObject({
      id: 'user-123',
      role: UserRoleMap.ADMIN,
      name: 'John Doe',
      email: 'mail@mail.com',
      status: UserStatusMap.ACTIVE,
      username: 'user-123',
      createdAt,
      updatedAt,
    });
    expect(user.info).toBeUndefined();
    expect(user.deletedAt).toBeUndefined();
  });

  it('rejects invalid dates with the user alias', () => {
    expect(() => User.tryCreate(userProps({ createdAt: new Date('invalid') })))
      .toThrow('Invalid user created_at');
    expect(() => User.tryCreate(userProps({ updatedAt: new Date('invalid') })))
      .toThrow('Invalid user updated_at');
    expect(() => User.tryCreate(userProps({ deletedAt: new Date('invalid') })))
      .toThrow('Invalid user deleted_at');
  });

  it('flattens the nested user info when converting to the interface', () => {
    const info = UserInfo.tryCreate({
      total: 10,
      totalSuccess: 7,
      totalFailures: 3,
      failedAttempts: 2,
      lastAuthenticationAt: new Date('2024-06-01T12:34:56.000Z'),
    });
    const user = User.tryCreate(userProps({ info }));

    const flat = User.toInterface(user);

    expect(flat.info).toEqual({
      total: 10,
      totalSuccess: 7,
      totalFailures: 3,
      failedAttempts: 2,
      lastAuthenticationAt: new Date('2024-06-01T12:34:56.000Z'),
    });
    expect(flat.info).not.toBeInstanceOf(UserInfo);
  });

  it('leaves info undefined when the user has no info', () => {
    const user = User.tryCreate(userProps());

    expect(User.toInterface(user).info).toBeUndefined();
  });

  it('keeps every scalar field when converting to the interface', () => {
    const updatedAt = new Date('2023-01-02T00:00:00.000Z');
    const deletedAt = new Date('2023-01-03T00:00:00.000Z');
    const user = User.tryCreate(userProps({ updatedAt, deletedAt }));

    expect(User.toInterface(user)).toEqual({
      id: 'user-123',
      role: UserRoleMap.ADMIN,
      name: 'John Doe',
      info: undefined,
      email: 'mail@mail.com',
      status: UserStatusMap.ACTIVE,
      username: 'user-123',
      createdAt,
      updatedAt,
      deletedAt,
    });
  });
});