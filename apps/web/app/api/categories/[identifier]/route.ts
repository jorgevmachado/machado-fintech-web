import { NextRequest, NextResponse } from 'next/server';

import { categoryApiService } from '@/src/modules/category';

import { requestService } from '@/src/shared/request';

type CategoryRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: CategoryRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await categoryApiService.delete(token, identifier);
  }, 'Could not delete category.');
}

export async function PUT(
  request: NextRequest,
  context: CategoryRouteContext
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await categoryApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update category.');
}