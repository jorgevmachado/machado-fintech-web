import { NextRequest, NextResponse } from 'next/server';

import {
  institutionApiService
} from '@/src/modules/institution';

import { requestService } from '@/src/shared/request';

type InstitutionRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: InstitutionRouteContext
): Promise<NextResponse> {
  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await institutionApiService.delete(token, identifier);
  }, 'Could not delete Institution.');
}


export async function PUT(
  request: NextRequest,
  context: InstitutionRouteContext
): Promise<NextResponse> {

  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await institutionApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update Institution.');
}