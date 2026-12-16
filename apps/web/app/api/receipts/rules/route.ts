import { NextRequest, NextResponse } from 'next/server';

import { receiptRulesApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptRulesApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not load list of receipt rules.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptRulesApiService.create(
      token,
      await requestService.readJsonObject(request),
    );
  }, 'Could not create receipt rules.');
}
