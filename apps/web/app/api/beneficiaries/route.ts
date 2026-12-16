import { NextRequest ,NextResponse } from 'next/server';

import { beneficiaryApiService } from '@/src/modules/beneficiary';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await beneficiaryApiService.fetchList(token, request.nextUrl.searchParams)
  }, 'Could not fetch Beneficiaries.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await beneficiaryApiService.create(token, await requestService.readJsonObject(request))
  }, 'Could not create Beneficiary.');
}