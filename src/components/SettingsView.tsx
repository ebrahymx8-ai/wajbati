'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  LogOut,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { DEFAULT_GOALS, formatNumber, sanitizeNonNegative } from '@/lib/nutrition';
import type { DailyGoals } from '@/types/nutrition';

interface SettingsViewProps {
  goals: DailyGoals;
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  onSaveGoals: (nextGoals: DailyGoals) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  goals,
  supabaseConfigured,
  geminiConfigured,
  onSaveGoals,
  onLogout,
}: SettingsViewProps) {
  const [calories, setCalories] = useState(String(goals.calories_goal));
  const [protein, setProtein] = useState(String(goals.protein_goal));
  const [carbs, setCarbs] = useState(String(goals.carbs_goal));
  const [fat, setFat] = useState(String(goals.fat_goal));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const macroCaloriesEstimate =
    sanitizeNonNegative(protein, 0) * 4 +
    sanitizeNonNegative(carbs, 0) * 4 +
    sanitizeNonNegative(fat, 0) * 9;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await onSaveGoals({
        id: 'default',
        calories_goal: Math.max(100, sanitizeNonNegative(calories, 2650)),
        protein_goal: sanitizeNonNegative(protein, 195),
        carbs_goal: sanitizeNonNegative(carbs, 240),
        fat_goal: sanitizeNonNegative(fat, 75),
      });
      setSavedMsg('تم حفظ الأهداف اليومية بنجاح.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر حفظ الأهداف اليومية.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefaults() {
    setCalories(String(DEFAULT_GOALS.calories_goal));
    setProtein(String(DEFAULT_GOALS.protein_goal));
    setCarbs(String(DEFAULT_GOALS.carbs_goal));
    setFat(String(DEFAULT_GOALS.fat_goal));
  }

  return (
    <section className="space-y-4">
      {/* الأهداف اليومية */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <Target className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[var(--text)]">
                الأهداف اليومية
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                عدّل السعرات والماكروز اليومية حسب خطتك
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            الافتراضي
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-[#10B981]">
              السعرات الحرارية
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="100"
              step="10"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="num-tabular mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base font-extrabold text-[var(--text)] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#3B82F6]">
              البروتين (جم)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              className="num-tabular mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base font-extrabold text-[var(--text)] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#F59E0B]">
              الكربوهيدرات (جم)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              className="num-tabular mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base font-extrabold text-[var(--text)] focus:border-[#F59E0B] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#F43F5E]">
              الدهون (جم)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="num-tabular mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base font-extrabold text-[var(--text)] focus:border-[#F43F5E] focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
          إجمالي سعرات الماكروز المدخلة:{' '}
          <strong className="num-tabular text-[var(--text)]">
            {formatNumber(macroCaloriesEstimate, 0)} سعرة
          </strong>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2.5 text-xs font-semibold text-[#F43F5E]">
            {error}
          </div>
        )}
        {savedMsg && (
          <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2.5 text-xs font-semibold text-[#10B981]">
            {savedMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] py-3 text-sm font-extrabold text-[#0F172A] transition hover:bg-[#34D399] disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>جارٍ الحفظ...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>حفظ الأهداف اليومية</span>
            </>
          )}
        </button>
      </form>

      {/* المظهر */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <div>
          <div className="text-sm font-extrabold text-[var(--text)]">
            مظهر التطبيق
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            التبديل بين الوضع الليلي المريح والوضع النهاري
          </div>
        </div>
        <ThemeToggle />
      </div>

      {/* حالة الربط مع الخدمات */}
      <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="text-sm font-extrabold text-[var(--text)]">
          حالة الربط والبيئة
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-[var(--text)]">
            <Database className="h-4 w-4 text-[#3B82F6]" />
            قاعدة بيانات Supabase
          </span>
          {supabaseConfigured ? (
            <span className="inline-flex items-center gap-1 font-bold text-[#10B981]">
              <CheckCircle2 className="h-4 w-4" />
              مرتبط
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-bold text-[#F59E0B]">
              <XCircle className="h-4 w-4" />
              بانتظار المفاتيح في .env.local
            </span>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-[var(--text)]">
            <Sparkles className="h-4 w-4 text-[#10B981]" />
            تحليل الصور (Gemini 3.5 Flash Lite)
          </span>
          {geminiConfigured ? (
            <span className="inline-flex items-center gap-1 font-bold text-[#10B981]">
              <CheckCircle2 className="h-4 w-4" />
              مفعّل
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-bold text-[#F59E0B]">
              <XCircle className="h-4 w-4" />
              بانتظار GEMINI_API_KEY
            </span>
          )}
        </div>
      </div>

      {/* تسجيل الخروج */}
      <button
        type="button"
        onClick={onLogout}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 py-3 text-sm font-extrabold text-[#F43F5E] transition hover:bg-[#F43F5E]/15"
      >
        <LogOut className="h-4 w-4" />
        <span>قفل التطبيق / تسجيل الخروج</span>
      </button>
    </section>
  );
}
