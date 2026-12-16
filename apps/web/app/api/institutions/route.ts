import { NextRequest ,NextResponse } from 'next/server';

import { institutionApiService } from '@/src/modules/institution';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await institutionApiService.fetchList(token, request.nextUrl.searchParams)
  }, 'Could not fetch Institutions.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await institutionApiService.create(token, await requestService.readJsonObject(request))
  }, 'Could not create Institution.');
}