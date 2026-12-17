import { NextRequest ,NextResponse } from 'next/server';

import { payerApiService } from '@/src/modules/payer';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await payerApiService.fetchList(token, request.nextUrl.searchParams)
  }, 'Could not fetch payers.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await payerApiService.create(token, await requestService.readJsonObject(request))
  }, 'Could not create payer.');
}