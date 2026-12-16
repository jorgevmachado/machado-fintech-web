import { NextRequest, NextResponse } from 'next/server';

import {
  payerApiService
} from '@/src/modules/payer';

import { requestService } from '@/src/shared/request';

type PayerRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: PayerRouteContext
): Promise<NextResponse> {
  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await payerApiService.delete(token, identifier);
  }, 'Could not delete Payer.');
}


export async function PUT(
  request: NextRequest,
  context: PayerRouteContext
): Promise<NextResponse> {

  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await payerApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update Payer.');
}