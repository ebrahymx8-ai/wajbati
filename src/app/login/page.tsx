'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Delete,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setPinConfigured(Boolean(data?.pinConfigured));
        if (data?.authenticated) {
          router.replace(nextPath);
        }
      })
      .catch(() => {
        if (active) setPinConfigured(true);
      });
    return () => {
      active = false;
    };
  }, [nextPath, router]);

  async function submitPin(valueToSubmit: string) {
    if (!valueToSubmit.trim() || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: valueToSubmit }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'رمز الدخول غير صحيح.');
        setLoading(false);
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('تعذر الاتصال بالخادم. حاول مرة أخرى.');
      setLoading(false);
    }
  }

  function handleDigit(digit: string) {
    if (loading || pin.length >= 12) return;
    setError(null);
    setPin((prev) => prev + digit);
  }

  function handleBackspace() {
    if (loading) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="fixed top-4 left-4 z-10">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-2xl shadow-black/20">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#10B981]/30 bg-[#0F172A] shadow-lg shadow-[#10B981]/10">
            <img
              src="/icon.svg"
              alt="أيقونة وجباتي"
              className="h-14 w-14 object-contain"
            />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
            وجباتي
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            أدخل رمز الحماية الشخصي للمتابعة
          </p>
        </div>

        {pinConfigured === false && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 text-xs leading-relaxed text-[#F59E0B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              متغير <code className="font-mono font-bold">APP_PIN</code> غير
              مضبوط في ملف <code className="font-mono">.env.local</code>. أضف{' '}
              <code className="font-mono">APP_PIN=1234</code> وأعد تشغيل الخادم.
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPin(pin);
          }}
          className="mt-6 space-y-4"
        >
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              autoComplete="current-password"
              value={pin}
              onChange={(e) => {
                setError(null);
                setPin(e.target.value);
              }}
              placeholder="أدخل رمز PIN"
              className="num-tabular w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] py-3.5 pr-10 pl-4 text-center text-xl font-bold tracking-[0.35em] text-[var(--text)] placeholder:text-sm placeholder:tracking-normal placeholder:font-normal placeholder:text-[var(--text-muted)] focus:border-[#10B981] focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs font-medium text-[#F43F5E]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* لوحة أرقام سريعة للجوال */}
          <div className="grid grid-cols-3 gap-2.5 pt-1" dir="ltr">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="num-tabular h-12 rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-lg font-bold text-[var(--text)] transition hover:border-[#10B981]/50 active:scale-95"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError(null);
              }}
              className="h-12 rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] active:scale-95"
            >
              مسح
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="num-tabular h-12 rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-lg font-bold text-[var(--text)] transition hover:border-[#10B981]/50 active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="حذف رقم"
              className="flex h-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition hover:text-[var(--text)] active:scale-95"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] py-3.5 text-base font-bold text-[#0F172A] shadow-lg shadow-[#10B981]/20 transition hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>جارٍ التحقق...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-5 w-5" />
                <span>دخول إلى وجباتي</span>
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-[var(--text-muted)]">
          جارٍ التحميل...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
