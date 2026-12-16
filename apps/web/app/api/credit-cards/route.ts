import { NextRequest ,NextResponse } from 'next/server';

import { creditCardApiService } from '@/src/modules/credit-card';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await creditCardApiService.fetchList(token, request.nextUrl.searchParams)
  }, 'Could not fetch credit cards.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await creditCardApiService.create(token, await requestService.readJsonObject(request))
  }, 'Could not create credit card.');
}