import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  isPinConfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth';

export async function isRequestAuthenticated(): Promise<boolean> {
  if (!isPinConfigured()) {
    return false;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireApiAuth(): Promise<NextResponse | null> {
  if (!isPinConfigured()) {
    return NextResponse.json(
      {
        error:
          'متغير APP_PIN غير مضبوط على الخادم. يرجى إضافته في ملف البيئة لإتاحة الدخول.',
      },
      { status: 503 }
    );
  }

  const authenticated = await isRequestAuthenticated();
  if (!authenticated) {
    return NextResponse.json(
      { error: 'غير مصرح. يرجى تسجيل الدخول برمز PIN أولاً.' },
      { status: 401 }
    );
  }

  return null;
}
