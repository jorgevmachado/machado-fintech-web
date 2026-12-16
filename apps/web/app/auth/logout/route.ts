import { NextResponse } from 'next/server';

import { clearAuthCookie } from '@/src/modules/auth/session';

export async function GET(request: Request): Promise<NextResponse> {
  await clearAuthCookie();
  return NextResponse.redirect(new URL('/join', request.url));
}
