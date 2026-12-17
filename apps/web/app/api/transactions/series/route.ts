import { NextRequest, NextResponse } from 'next/server';

import { transactionSeriesApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await transactionSeriesApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch transaction series.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await transactionSeriesApiService.create(token, await requestService.readJsonObject(request));
  }, 'Could not create transaction series.');
}