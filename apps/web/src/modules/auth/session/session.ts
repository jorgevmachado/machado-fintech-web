import 'server-only';

import { cookies } from 'next/headers';

import { DateVO ,HttpClient ,Token } from '@fintech/shared';
import {
  TUser ,
  User ,
  UserInfo ,
  UserRoleEnum ,UserStatusEnum ,
} from '../schemas';

const FINANCE_API_BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:8000'
const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME || 'auth-token';
const AUTH_TOKEN_MAX_AGE_IN_SECONDS = parseInt(process.env.AUTH_TOKEN_MAX_AGE_IN_SECONDS || '86400', 10);

export type  SessionResult = {
  token?: string;
  isAuthenticated: boolean;
}

type UserInfoApiData = {
  total: number;
  total_success: number;
  total_failures: number;
  failed_attempts: number;
  last_authentication_at?: string;
}

type UserApiData = {
  id: string;
  role: UserRoleEnum;
  name: string;
  info?: UserInfoApiData;
  email: string;
  status: UserStatusEnum;
  username: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export const clearAuthCookie = async (): Promise<void> => {
  const cookieStore = await cookies();

  cookieStore.delete(AUTH_COOKIE_NAME);
};

export const setAuthCookie = async (token: string, auth_cookie: string = AUTH_COOKIE_NAME): Promise<void> => {
  const cookieStore = await cookies();

  cookieStore.set(auth_cookie, token,{
    httpOnly: true ,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' ,
    maxAge: AUTH_TOKEN_MAX_AGE_IN_SECONDS ,
  });
}

export const getServerSession = async (auth_cookie: string = AUTH_COOKIE_NAME): Promise<SessionResult> => {
  try {
    const cookieStore = await cookies();

    const token = cookieStore.get(auth_cookie)?.value;

    if(!token) {
      return {
        isAuthenticated: false,
      }
    }

    const result = Token.tryCreate(token);
    if (result.isFailure || result.instance.isExpired) {
      return {
        isAuthenticated: false,
      };
    }

    return {
      token: result.instance.value,
      isAuthenticated: true,
    }
  } catch {
    return {
      isAuthenticated: false,
    }
  }
}

export const getAuthenticatedUser = async (token?: string): Promise<User | undefined> => {
  if (!token) {
    return undefined;
  }

  const client = await HttpClient.get<UserApiData>({
    path: '/auth/me',
    baseUrl: FINANCE_API_BASE_URL,
    config: { token } ,
  });

  if(client.isFailure || !client.instance) {
    return;
  }

  const user = client.instance;

  return User.tryCreate({
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
    username: user.username,
    info: user.info ? UserInfo.tryCreate({
      total: user.info.total,
      totalSuccess: user.info.total_success,
      totalFailures: user.info.total_failures,
      failedAttempts: user.info.failed_attempts,
      lastAuthenticationAt: DateVO.format.dateTimeStringToDate(user.info.last_authentication_at),
    }) : undefined,
    createdAt: DateVO.format.dateTimeStringToDate(user.created_at) as Date,
    updatedAt: DateVO.format.dateTimeStringToDate(user.updated_at),
    deletedAt: DateVO.format.dateTimeStringToDate(user.deleted_at),
  })
}

/**
 * Devolve o usuário já no formato serializável (`TUser`), pronto para o
 * `<UserProvider>` no root layout.
 *
 * A conversão acontece aqui, e não no layout, porque o React Flight recusa
 * instâncias de classe em props de Client Component — `User.toInterface`
 * achata o `User` (e o `UserInfo` aninhado) num objeto literal plano.
 */
export const getAuthenticatedUserBootstrap = async (
  isAuthenticated: boolean ,
  token?: string ,
): Promise<{ initialUser?: TUser; tokenExpiresAt?: number }> => {

  if (!isAuthenticated || !token) {
    return {
      initialUser: undefined ,
      tokenExpiresAt: undefined ,
    };
  }

  const tokenValueObject = Token.tryCreate(token);

  if(!tokenValueObject.isOk) {
    return {
      initialUser: undefined,
      tokenExpiresAt: undefined,
    }
  }

  const tokenExpiresAt = tokenValueObject.instance.expiration;
  if (tokenValueObject.instance.isExpired) {
    return {
      initialUser: undefined,
      tokenExpiresAt,
    };
  }

  const initialUser = await getAuthenticatedUser(token);

  return {
    initialUser: initialUser ? User.toInterface(initialUser) : undefined,
    tokenExpiresAt,
  };
};