import { NextResponse, type NextRequest } from 'next/server';
import {
  isPinConfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth';

const PUBLIC_PATHS = new Set([
  '/login',
  '/manifest.json',
  '/icon.svg',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/apple-touch-icon.png',
  '/favicon.ico',
]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/auth/') ||
    PUBLIC_PATHS.has(pathname)
  ) {
    return NextResponse.next();
  }

  const pinConfigured = isPinConfigured();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authenticated = pinConfigured && (await verifySessionToken(token));

  if (authenticated) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      {
        error: pinConfigured
          ? 'انتهت الجلسة أو غير مصرح. يرجى إدخال رمز PIN.'
          : 'متغير APP_PIN غير مضبوط على الخادم.',
      },
      { status: pinConfigured ? 401 : 503 }
    );
  }

  const loginUrl = new URL('/login', request.url);
  if (pathname !== '/') {
    loginUrl.searchParams.set('next', pathname);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
