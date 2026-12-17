import { NextRequest, NextResponse } from 'next/server';

import { receiptApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

/**
 * Upload em lote. O body é `multipart/form-data`, não JSON: por isso não passa
 * pelo `readJsonObject` — o `FormData` vai direto para a API.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptApiService.batchUpload(token, await request.formData());
  }, 'Could not batch list of receipts.');
}
