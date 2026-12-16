import { NextRequest ,NextResponse } from 'next/server';

import { categoryApiService } from '@/src/modules/category';

import { requestService } from '@/src/shared/request/service';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await categoryApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch categories.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await categoryApiService.create(token, await requestService.readJsonObject(request));
  }, 'Could not create category.');
}