'use client';

import { useMemo, useState } from 'react';
import {
  Bookmark,
  Droplets,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { createClientItemId, formatNumber } from '@/lib/nutrition';
import type { MealDraft, SavedMealRecord } from '@/types/nutrition';

interface SavedMealsViewProps {
  savedMeals: SavedMealRecord[];
  selectedDate: string;
  onUseSavedMeal: (draft: MealDraft, savedMealId: string) => void;
  onDeleteSavedMeal: (id: string) => Promise<void>;
}

export function SavedMealsView({
  savedMeals,
  selectedDate,
  onUseSavedMeal,
  onDeleteSavedMeal,
}: SavedMealsViewProps) {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedMeals;
    return savedMeals.filter((m) => m.name.toLowerCase().includes(q));
  }, [savedMeals, query]);

  function handleSelect(meal: SavedMealRecord) {
    onUseSavedMeal(
      {
        log_date: selectedDate,
        name: meal.name,
        meal_type: meal.meal_type,
        added_fat_grams: meal.added_fat_grams,
        overall_confidence: null,
        source: 'saved',
        notes: '',
        items: (meal.items || []).map((it) => ({
          ...it,
          id: createClientItemId(),
        })),
      },
      meal.id
    );
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteSavedMeal(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#10B981]" />
          <h2 className="text-base font-extrabold text-[var(--text)]">
            الوجبات المحفوظة ({savedMeals.length})
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          استدعِ أي وجبة متكررة بضغطة زر ثم عدّل الوزن أو الدهون المضافة فقط قبل
          التسجيل.
        </p>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في وجباتك المحفوظة..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-9 pl-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[#10B981] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-8 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-bold text-[var(--text)]">
            {savedMeals.length === 0
              ? 'لا توجد وجبات محفوظة بعد'
              : 'لا توجد نتائج مطابقة للبحث'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            عند تسجيل أي وجبة يمكنك تفعيل خيار حفظها هنا للوصول السريع لاحقاً.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((meal) => (
            <div
              key={meal.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[var(--bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                      {meal.meal_type}
                    </span>
                    {meal.added_fat_grams > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F43F5E]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F43F5E]">
                        <Droplets className="h-3 w-3" />
                        <span className="num-tabular">
                          {formatNumber(meal.added_fat_grams, 1)}
                        </span>{' '}
                        جم دهون مضافة
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 truncate text-base font-bold text-[var(--text)]">
                    {meal.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {meal.items.length} مكونات
                    {meal.use_count > 0 ? ` • استُخدمت ${meal.use_count} مرة` : ''}
                  </p>
                </div>

                <div className="text-left">
                  <div className="num-tabular text-lg font-extrabold text-[#10B981]">
                    {formatNumber(meal.total_calories, 0)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">سعرة</div>
                </div>
              </div>

              <div className="num-tabular mt-3 flex items-center gap-3 rounded-xl bg-[var(--bg)] px-3 py-2 text-xs font-bold">
                <span className="text-[#3B82F6]">
                  P {formatNumber(meal.total_protein, 1)}g
                </span>
                <span className="text-[#F59E0B]">
                  C {formatNumber(meal.total_carbs, 1)}g
                </span>
                <span className="text-[#F43F5E]">
                  F {formatNumber(meal.total_fat, 1)}g
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelect(meal)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#10B981] py-2.5 text-xs font-extrabold text-[#0F172A] transition hover:bg-[#34D399]"
                >
                  <PlusCircle className="h-4 w-4" />
                  استدعاء وتعديل الوزن/الدهون
                </button>
                <button
                  type="button"
                  disabled={deletingId === meal.id}
                  onClick={() => handleDelete(meal.id)}
                  aria-label="حذف الوجبة المحفوظة"
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 text-[#F43F5E] transition hover:border-[#F43F5E]/60 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
