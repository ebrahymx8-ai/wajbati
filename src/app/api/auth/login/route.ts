import { NextResponse, type NextRequest } from 'next/server';
import {
  createSessionToken,
  isPinConfigured,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyPinInput,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    if (!isPinConfigured()) {
      return NextResponse.json(
        {
          error:
            'متغير البيئة APP_PIN غير مضبوط. أضف APP_PIN في ملف .env.local وأعد تشغيل الخادم.',
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const pin = typeof body?.pin === 'string' ? body.pin : '';

    if (!pin.trim()) {
      return NextResponse.json(
        { error: 'يرجى إدخال رمز الدخول (PIN).' },
        { status: 400 }
      );
    }

    if (!verifyPinInput(pin)) {
      return NextResponse.json(
        { error: 'رمز الدخول غير صحيح.' },
        { status: 401 }
      );
    }

    const isHttps =
      request.nextUrl.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https';

    const token = await createSessionToken();
    const response = NextResponse.json({ ok: true });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'تعذر إتمام تسجيل الدخول.' },
      { status: 500 }
    );
  }
}
