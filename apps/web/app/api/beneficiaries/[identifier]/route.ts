import { NextRequest, NextResponse } from 'next/server';

import {
  beneficiaryApiService
} from '@/src/modules/beneficiary';

import { requestService } from '@/src/shared/request';

type BeneficiaryRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function DELETE(
  _: NextRequest,
  context: BeneficiaryRouteContext
): Promise<NextResponse> {
  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await beneficiaryApiService.delete(token, identifier);
  }, 'Could not delete Beneficiary.');
}


export async function PUT(
  request: NextRequest,
  context: BeneficiaryRouteContext
): Promise<NextResponse> {

  return requestService.execute(async (token: string) => {
    const { identifier } = await context.params;
    return await beneficiaryApiService.update(token, identifier, await requestService.readJsonObject(request));
  }, 'Could not update Beneficiary.');
}