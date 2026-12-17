import { NextRequest, NextResponse } from 'next/server';

import { paymentApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

/** Agregados de um período; a rota devolve tudo de uma vez, sem paginação. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const params: Record<string, string> = {};
    request.nextUrl.searchParams.forEach((value, field) => {
      params[field] = value;
    });

    return await paymentApiService.fetchDashboard(token, params);
  }, 'Could not load payment dashboard.');
}
