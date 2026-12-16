import { NextRequest, NextResponse } from 'next/server';

import { receiptRulesApiService } from '@/src/modules/receipts';
import { requestService } from '@/src/shared/request';

type ReceiptRulesRouteContext = {
  params: Promise<{ identifier: string }>;
};

export async function GET(
  _: NextRequest,
  context: ReceiptRulesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await receiptRulesApiService.fetchItem(token, identifier);
  }, 'Could not load receipt rules.');
}

export async function PUT(
  request: NextRequest,
  context: ReceiptRulesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await receiptRulesApiService.update(
      token,
      identifier,
      await requestService.readJsonObject(request),
    );
  }, 'Could not update receipt rules.');
}

export async function DELETE(
  _: NextRequest,
  context: ReceiptRulesRouteContext,
): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    const { identifier } = await context.params;

    return await receiptRulesApiService.delete(token, identifier);
  }, 'Could not delete receipt rules.');
}
