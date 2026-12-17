import { NextRequest, NextResponse } from 'next/server';

import { accountApiService } from '@/src/modules/account';

import { requestService } from '@/src/shared/request';

type AccountRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: AccountRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await accountApiService.delete(token, identifier);
  }, 'Could not delete account.');
}

export async function PUT(
  request: NextRequest,
  context: AccountRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await accountApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update account.');
}