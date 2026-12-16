import { NextRequest, NextResponse } from 'next/server';

import { statementApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await statementApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch statement.');
}