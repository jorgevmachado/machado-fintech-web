import { NextRequest, NextResponse } from 'next/server';

import { transactionApiService } from '@/src/modules/transactions';

import { requestService } from '@/src/shared/request';

type TransactionRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: TransactionRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await transactionApiService.delete(token, identifier);
  }, 'Could not delete transaction.');
}

export async function PUT(
  request: NextRequest,
  context: TransactionRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await transactionApiService.update(
      token,
      identifier,
      await requestService.readJsonObject(request),
    );
  }, 'Could not update transaction.');
}