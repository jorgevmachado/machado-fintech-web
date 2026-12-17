import { NextRequest, NextResponse } from 'next/server';

import { receiptApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptApiService.fetchList(token, request.nextUrl.searchParams);
  }, 'Could not fetch receipts.');
}

/**
 * O POST desta rota é a confirmação do recibo (`/receipts/{id}/confirm`), não
 * uma criação: o recibo nasce do upload em lote, e a confirmação é o que gera o
 * pagamento. O `id` vem no body.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const body = await requestService.readJsonObject(request);

    return await receiptApiService.confirm(
      token,
      receiptApiService.toConfirmPersistApiData(body),
    );
  }, 'Could not confirm receipt.');
}

/** Edição da extração: o `id` vai no body e a API o usa como segmento da URL. */
export async function PUT(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await receiptApiService.persist(
      token,
      await requestService.readJsonObject(request),
    );
  }, 'Could not persist receipt.');
}
