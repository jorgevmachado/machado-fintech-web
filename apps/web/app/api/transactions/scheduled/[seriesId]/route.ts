import { NextRequest, NextResponse } from 'next/server';

import { scheduledTransactionApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

type ScheduledTransactionRouteContext = {
  params: Promise<{ seriesId: string }>;
};

export async function GET(
  request: NextRequest,
  context: ScheduledTransactionRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { seriesId } = await context.params;
    return await scheduledTransactionApiService.fetchListBySeries(
      token,
      seriesId,
      Object.fromEntries(request.nextUrl.searchParams),
    );
  }, 'Could not fetch scheduled transactions.');
}

/** Armazena uma ocorrência projetada: a série + `occurrence_index` dizem qual é. */
export async function POST(
  request: NextRequest,
  context: ScheduledTransactionRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { seriesId } = await context.params;
    return await scheduledTransactionApiService.createOccurrence(
      token,
      seriesId,
      await requestService.readJsonObject(request),
    );
  }, 'Could not create scheduled transaction.');
}