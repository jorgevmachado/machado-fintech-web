import { NextRequest, NextResponse } from 'next/server';

import { scheduledTransactionApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

type ScheduledOccurrenceRouteContext = {
  params: Promise<{ seriesId: string; identifier: string }>;
};

export async function GET(
  _: NextRequest,
  context: ScheduledOccurrenceRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { seriesId, identifier } = await context.params;
    return await scheduledTransactionApiService.fetchOccurrence(token, seriesId, identifier);
  }, 'Could not fetch scheduled transaction.');
}

export async function PUT(
  request: NextRequest,
  context: ScheduledOccurrenceRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { seriesId, identifier } = await context.params;
    return await scheduledTransactionApiService.updateOccurrence(
      token,
      seriesId,
      identifier,
      await requestService.readJsonObject(request),
    );
  }, 'Could not update scheduled transaction.');
}

/** Descarta a ocorrência armazenada, para ela voltar a seguir a série. */
export async function DELETE(
  _: NextRequest,
  context: ScheduledOccurrenceRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { seriesId, identifier } = await context.params;
    return await scheduledTransactionApiService.deleteOccurrence(token, seriesId, identifier);
  }, 'Could not delete scheduled transaction.');
}