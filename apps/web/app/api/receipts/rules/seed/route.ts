import { NextResponse } from 'next/server';

import { receiptRulesApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

/** Carrega os perfis padrão na conta do usuário logado. */
export async function POST(): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptRulesApiService.seed(token);
  }, 'Could not seed receipt rules.');
}
