import { NextRequest ,NextResponse } from 'next/server';

import { creditCardApiService } from '@/src/modules/credit-card';

import { requestService } from '@/src/shared/request';

type CreditCardRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function PUT(
  request: NextRequest,
  context: CreditCardRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await creditCardApiService.update(
      token,
      identifier,
      await requestService.readJsonObject(request),
    );
  }, 'Could not update credit card.');
}

export async function DELETE(
  _: NextRequest,
  context: CreditCardRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await creditCardApiService.delete(token, identifier);
  }, 'Could not delete credit card.');
}