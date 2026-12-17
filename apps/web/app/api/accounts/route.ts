import { NextRequest ,NextResponse } from 'next/server';

import { accountApiService } from '@/src/modules/account';

import { requestService } from '@/src/shared/request/service';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await accountApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch accounts.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await accountApiService.create(token, await requestService.readJsonObject(request));
  }, 'Could not create account.');
}