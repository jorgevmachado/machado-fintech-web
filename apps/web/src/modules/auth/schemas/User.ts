import { Schema } from '@/src/shared/schema';

import { UserRoleEnum ,UserStatusEnum } from './enum';
import { UserInfo ,type TUserInfo } from './UserInfo';

export type TUser =  {
  id: string;
  role: UserRoleEnum;
  name: string;
  info?: TUserInfo;
  email: string;
  status: UserStatusEnum;
  username: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class User extends Schema {
  public readonly id: string;
  public readonly role: UserRoleEnum;
  public readonly name: string;
  public readonly info?: UserInfo;
  public readonly email: string;
  public readonly status: UserStatusEnum;
  public readonly username: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TUser) {
    super();
    this.id = props.id;
    this.role = props.role;
    this.name = props.name;
    this.info = props.info;
    this.email = props.email;
    this.status = props.status;
    this.username = props.username;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TUser): User {
    Schema.validateDefaultSchemaDate({ alias: 'user', data: props });
    return new User(props);
  }

  public static toInterface(user: User): TUser {
    return {
      id: user.id,
      role: user.role,
      name: user.name,
      info: user.info ? UserInfo.toInterface(user.info) : undefined,
      email: user.email,
      status: user.status,
      username: user.username,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt,
    };
  }
}