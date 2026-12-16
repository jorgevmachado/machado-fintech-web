import type { UserRoleEnum ,UserStatusEnum } from './enum';

/** Payload cru de `/auth/*`: datas em ISO string e chaves em snake_case. */
export type TUserInfoApiData = {
  total: number;
  total_success: number;
  total_failures: number;
  failed_attempts: number;
  last_authentication_at?: string;
}

/** Payload cru de `/auth/*`: datas em ISO string e chaves em snake_case. */
export type TUserApiData = {
  id: string;
  role: UserRoleEnum;
  name: string;
  info?: TUserInfoApiData;
  email: string;
  status: UserStatusEnum;
  username: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}