import { NextRequest, NextResponse } from 'next/server';

import { paymentApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

/** Lista somente leitura: o pagamento nasce da confirmação de um recibo. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await paymentApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch payments.');
}
