import { NextRequest, NextResponse } from 'next/server';

import { transactionSeriesApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

type TransactionSeriesRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function GET(
  _: NextRequest,
  context: TransactionSeriesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await transactionSeriesApiService.fetchItem(token, identifier);
  }, 'Could not fetch transaction series.');
}

export async function PUT(
  request: NextRequest,
  context: TransactionSeriesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await transactionSeriesApiService.update(
      token,
      identifier,
      await requestService.readJsonObject(request),
    );
  }, 'Could not update transaction series.');
}

export async function DELETE(
  _: NextRequest,
  context: TransactionSeriesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await transactionSeriesApiService.delete(token, identifier);
  }, 'Could not delete transaction series.');
}