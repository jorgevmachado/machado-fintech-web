'use server';
import { HttpClient } from '@fintech/shared';

import type { TUserApiData } from '../schemas';

const FINANCE_API_BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:8000'

export async function registerAction(data: Record<string, string>): Promise<{ status: string; message: string; }> {
  try {
    const client = await HttpClient.post<TUserApiData>({
      path: '/auth/register',
      baseUrl: FINANCE_API_BASE_URL,
      config: { body: data }
    });

    if(client.isFailure) {
      return {
        status: 'error',
        message: 'auth.register.messages.error',
      };
    }
  } catch (error) {
    console.error('registerAction error:', error);
    return {
      status: 'error',
      message: 'auth.register.messages.error',
    };
  }
  return {
    status: 'success',
    message: 'auth.register.messages.success',
  }
}