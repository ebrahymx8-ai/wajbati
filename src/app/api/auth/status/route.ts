import { NextResponse } from 'next/server';
import { isPinConfigured } from '@/lib/auth';
import { isRequestAuthenticated } from '@/lib/server-auth';

export async function GET() {
  const pinConfigured = isPinConfigured();
  const authenticated = pinConfigured ? await isRequestAuthenticated() : false;
  return NextResponse.json({
    pinConfigured,
    authenticated,
  });
}
