'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Home,
  Loader2,
  Plus,
  Settings,
  Utensils,
} from 'lucide-react';
import { AnalyzeMealSheet } from '@/components/AnalyzeMealSheet';
import { MacroSummaryCard } from '@/components/MacroSummaryCard';
import { MealCard } from '@/components/MealCard';
import { MealReviewEditor } from '@/components/MealReviewEditor';
import { SavedMealsView } from '@/components/SavedMealsView';
import { SettingsView } from '@/components/SettingsView';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  createClientItemId,
  DEFAULT_GOALS,
  formatArabicDate,
  getTodayDateString,
  shiftDateString,
} from '@/lib/nutrition';
import type {
  DailyGoals,
  MealDraft,
  MealRecord,
  SavedMealRecord,
} from '@/types/nutrition';

type ActiveTab = 'today' | 'add' | 'saved' | 'settings';

export function WajbatiApp() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString);
  const [goals, setGoals] = useState<DailyGoals>(DEFAULT_GOALS);
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMealRecord[]>([]);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(true);

  const [loadingDay, setLoadingDay] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [editorDraft, setEditorDraft] = useState<MealDraft | null>(null);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [pendingSavedTemplateId, setPendingSavedTemplateId] = useState<string | null>(null);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }

  const fetchGoalsAndSaved = useCallback(async () => {
    try {
      const [goalsRes, savedRes] = await Promise.all([
        fetch('/api/goals'),
        fetch('/api/saved-meals'),
      ]);

      if (goalsRes.status === 401 || savedRes.status === 401) {
        router.replace('/login');
        return;
      }

      if (goalsRes.ok) {
        const gData = await goalsRes.json();
        if (gData.goals) setGoals(gData.goals);
        if (typeof gData.supabaseConfigured === 'boolean') {
          setSupabaseConfigured(gData.supabaseConfigured);
        }
        if (typeof gData.geminiConfigured === 'boolean') {
          setGeminiConfigured(gData.geminiConfigured);
        }
      }

      if (savedRes.ok) {
        const sData = await savedRes.json();
        if (Array.isArray(sData.savedMeals)) {
          setSavedMeals(sData.savedMeals);
        }
      }
    } catch {
      // handled silently on initial boot
    }
  }, [router]);

  const fetchMealsForDate = useCallback(
    async (dateStr: string) => {
      setLoadingDay(true);
      setErrorBanner(null);
      try {
        const res = await fetch(`/api/meals?date=${encodeURIComponent(dateStr)}`);
        if (res.status === 401) {
          router.replace('/login');
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'تعذر جلب وجبات اليوم.');
        }
        if (typeof data.supabaseConfigured === 'boolean') {
          setSupabaseConfigured(data.supabaseConfigured);
        }
        setMeals(Array.isArray(data.meals) ? data.meals : []);
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : 'تعذر تحميل سجل الوجبات.'
        );
      } finally {
        setLoadingDay(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetchGoalsAndSaved();
  }, [fetchGoalsAndSaved]);

  useEffect(() => {
    fetchMealsForDate(selectedDate);
  }, [selectedDate, fetchMealsForDate]);

  const consumedTotals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    let totalWeightGrams = 0;

    for (const meal of meals) {
      calories += Number(meal.total_calories || 0);
      protein += Number(meal.total_protein || 0);
      carbs += Number(meal.total_carbs || 0);
      fat += Number(meal.total_fat || 0);
      const itemsW = (meal.meal_items || []).reduce(
        (acc, it) => acc + Number(it.grams || 0),
        0
      );
      totalWeightGrams += itemsW + Number(meal.added_fat_grams || 0);
    }

    return { calories, protein, carbs, fat, totalWeightGrams };
  }, [meals]);

  function openNewMealEditor(draft: MealDraft, savedId?: string) {
    setEditingMealId(null);
    setPendingSavedTemplateId(savedId || null);
    setEditorDraft(draft);
  }

  function openEditMeal(meal: MealRecord) {
    setEditingMealId(meal.id);
    setPendingSavedTemplateId(null);
    setEditorDraft({
      id: meal.id,
      log_date: meal.log_date,
      name: meal.name,
      meal_type: meal.meal_type,
      added_fat_grams: meal.added_fat_grams,
      overall_confidence: meal.overall_confidence,
      source: meal.source,
      notes: meal.notes || '',
      items: meal.meal_items.map((it) => ({
        id: it.id || createClientItemId(),
        name: it.name,
        grams: it.grams,
        min_grams: it.min_grams,
        max_grams: it.max_grams,
        calories_per_100g: it.calories_per_100g,
        protein_per_100g: it.protein_per_100g,
        carbs_per_100g: it.carbs_per_100g,
        fat_per_100g: it.fat_per_100g,
        confidence_note: it.confidence_note,
      })),
    });
  }

  async function handleSaveMealDraft(
    draft: MealDraft,
    saveAsTemplate: boolean
  ) {
    if (editingMealId) {
      const res = await fetch(`/api/meals/${editingMealId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'تعذر تحديث الوجبة.');
      }
      setEditorDraft(null);
      setEditingMealId(null);
      await fetchMealsForDate(selectedDate);
      showToast('تم تحديث الوجبة بنجاح');
      return;
    }

    const res = await fetch('/api/meals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, saveAsTemplate }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'تعذر حفظ الوجبة.');
    }

    if (pendingSavedTemplateId) {
      fetch(`/api/saved-meals/${pendingSavedTemplateId}`, {
        method: 'PATCH',
      }).catch(() => {});
    }

    setEditorDraft(null);
    setPendingSavedTemplateId(null);
    setSelectedDate(draft.log_date);
    setActiveTab('today');
    await Promise.all([fetchMealsForDate(draft.log_date), fetchGoalsAndSaved()]);
    showToast(
      saveAsTemplate
        ? 'تم تسجيل الوجبة وحفظها في المفضلة'
        : 'تم تسجيل الوجبة في السجل اليومي'
    );
  }

  async function handleDeleteMeal(mealId: string) {
    const res = await fetch(`/api/meals/${mealId}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorBanner(data?.error || 'تعذر حذف الوجبة.');
      return;
    }
    setMeals((prev) => prev.filter((m) => m.id !== mealId));
    showToast('تم حذف الوجبة');
  }

  async function handleSaveMealAsTemplate(meal: MealRecord) {
    const res = await fetch('/api/saved-meals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: meal.name,
        meal_type: meal.meal_type,
        added_fat_grams: meal.added_fat_grams,
        items: meal.meal_items,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorBanner(data?.error || 'تعذر حفظ الوجبة في المفضلة.');
      return;
    }
    await fetchGoalsAndSaved();
    showToast('تمت إضافة الوجبة إلى الوجبات المحفوظة');
  }

  async function handleDeleteSavedMeal(id: string) {
    const res = await fetch(`/api/saved-meals/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSavedMeals((prev) => prev.filter((m) => m.id !== id));
      showToast('تم حذف الوجبة المحفوظة');
    }
  }

  async function handleSaveGoals(nextGoals: DailyGoals) {
    const res = await fetch('/api/goals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextGoals),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'تعذر تحديث الأهداف اليومية.');
    }
    if (data.goals) {
      setGoals(data.goals);
    }
    showToast('تم تحديث الأهداف اليومية');
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  const isToday = selectedDate === getTodayDateString();

  return (
    <div className="min-h-dvh pb-24">
      {/* الشريط العلوي */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#10B981]/30 bg-[#0F172A]">
              <img
                src="/icon.svg"
                alt="وجباتي"
                className="h-9 w-9 object-contain"
              />
            </div>
            <div>
              <h1 className="text-lg font-extrabold leading-tight text-[var(--text)]">
                وجباتي
              </h1>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                تتبع السعرات والماكروز بدقة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-extrabold text-[#0F172A] shadow-sm transition hover:bg-[#34D399] active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>وجبة</span>
            </button>
          </div>
        </div>
      </header>

      {/* المحتوى الرئيسي */}
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {!supabaseConfigured && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 text-xs leading-relaxed text-[#F59E0B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong className="font-bold">تنبيه الإعداد:</strong> قاعدة بيانات{' '}
              <span className="font-semibold">Supabase</span> غير مربوطة بعد.
              أضف <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> و{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> في{' '}
              <code className="font-mono">.env.local</code> وشغّل ملف{' '}
              <code className="font-mono">supabase/schema.sql</code>.
            </div>
          </div>
        )}

        {errorBanner && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-xs font-semibold text-[#F43F5E]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline"
            >
              إغلاق
            </button>
          </div>
        )}

        {activeTab === 'today' && (
          <>
            {/* شريط التنقل بين الأيام */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedDate((d) => shiftDateString(d, -1))
                }
                aria-label="اليوم السابق"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg)] text-[var(--text)] transition hover:border-[#10B981]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#10B981]" />
                <span className="text-sm font-extrabold text-[var(--text)]">
                  {formatArabicDate(selectedDate)}
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  aria-label="اختيار تاريخ"
                  className="num-tabular rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-semibold text-[var(--text-muted)] focus:border-[#10B981] focus:outline-none"
                />
                {!isToday && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(getTodayDateString())}
                    className="rounded-lg bg-[#10B981]/15 px-2 py-1 text-[11px] font-bold text-[#10B981]"
                  >
                    اليوم
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedDate((d) => shiftDateString(d, 1))
                }
                aria-label="اليوم التالي"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg)] text-[var(--text)] transition hover:border-[#10B981]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            </div>

            {/* ملخص السعرات والماكروز */}
            <MacroSummaryCard goals={goals} consumed={consumedTotals} />

            {/* سجل وجبات اليوم */}
            <section className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[var(--text)]">
                  وجبات {formatArabicDate(selectedDate)} ({meals.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('add')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#10B981]"
                >
                  <Plus className="h-4 w-4" />
                  إضافة وجبة
                </button>
              </div>

              {loadingDay ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] py-10 text-sm text-[var(--text-muted)]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
                  <span>جارٍ تحميل السجل...</span>
                </div>
              ) : meals.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--card)] p-8 text-center">
                  <Utensils className="mx-auto h-9 w-9 text-[var(--text-muted)]" />
                  <p className="mt-3 text-sm font-bold text-[var(--text)]">
                    لا توجد وجبات مسجلة لهذا اليوم
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    صوّر وجبتك للتحليل الفوري، أو اختر من وجباتك المحفوظة.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('add')}
                      className="rounded-xl bg-[#10B981] px-4 py-2 text-xs font-extrabold text-[#0F172A]"
                    >
                      إضافة أو تحليل وجبة
                    </button>
                    {savedMeals.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('saved')}
                        className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--text)]"
                      >
                        من المحفوظة ({savedMeals.length})
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {meals.map((meal) => (
                    <MealCard
                      key={meal.id}
                      meal={meal}
                      onEdit={openEditMeal}
                      onDelete={handleDeleteMeal}
                      onSaveAsTemplate={handleSaveMealAsTemplate}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'add' && (
          <AnalyzeMealSheet
            selectedDate={selectedDate}
            geminiConfigured={geminiConfigured}
            onDraftReady={(draft) => openNewMealEditor(draft)}
          />
        )}

        {activeTab === 'saved' && (
          <SavedMealsView
            savedMeals={savedMeals}
            selectedDate={selectedDate}
            onUseSavedMeal={(draft, id) => openNewMealEditor(draft, id)}
            onDeleteSavedMeal={handleDeleteSavedMeal}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            goals={goals}
            supabaseConfigured={supabaseConfigured}
            geminiConfigured={geminiConfigured}
            onSaveGoals={handleSaveGoals}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* شريط التنقل السفلي (Mobile-First) */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border)] bg-[var(--card)]/95 px-2 py-2 backdrop-blur-md">
        <div className="mx-auto grid max-w-2xl grid-cols-4 gap-1">
          {[
            { id: 'today' as const, label: 'السجل', icon: Home },
            { id: 'add' as const, label: 'إضافة', icon: Plus },
            { id: 'saved' as const, label: 'المحفوظة', icon: Bookmark },
            { id: 'settings' as const, label: 'الإعدادات', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* نافذة مراجعة وتعديل الوجبة */}
      {editorDraft && (
        <MealReviewEditor
          initialDraft={editorDraft}
          isEditing={Boolean(editingMealId)}
          onClose={() => {
            setEditorDraft(null);
            setEditingMealId(null);
            setPendingSavedTemplateId(null);
          }}
          onSave={handleSaveMealDraft}
        />
      )}

      {/* إشعار سريع */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-[#10B981]/40 bg-[#0F172A] px-4 py-2.5 text-xs font-bold text-[#10B981] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
