import { NextRequest, NextResponse } from 'next/server';

import { transactionApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await transactionApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch transactions.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await transactionApiService.create(token, await requestService.readJsonObject(request));
  }, 'Could not create transaction.');
}