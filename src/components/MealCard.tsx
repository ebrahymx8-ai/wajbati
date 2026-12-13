'use client';

import { useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Droplets,
  Pencil,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatNumber } from '@/lib/nutrition';
import type { MealRecord } from '@/types/nutrition';

interface MealCardProps {
  meal: MealRecord;
  onEdit: (meal: MealRecord) => void;
  onDelete: (mealId: string) => Promise<void>;
  onSaveAsTemplate: (meal: MealRecord) => Promise<void>;
}

const CONFIDENCE_STYLE: Record<string, string> = {
  عالية: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
  متوسطة: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
  منخفضة: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/30',
};

export function MealCard({
  meal,
  onEdit,
  onDelete,
  onSaveAsTemplate,
}: MealCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const itemsWeight = meal.meal_items.reduce((acc, it) => acc + Number(it.grams || 0), 0);
  const totalWeight = itemsWeight + Number(meal.added_fat_grams || 0);

  async function handleConfirmDelete() {
    setBusy(true);
    try {
      await onDelete(meal.id);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  async function handleSaveTemplate() {
    setBusy(true);
    try {
      await onSaveAsTemplate(meal);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-lg bg-[var(--bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
              {meal.meal_type}
            </span>

            {meal.source === 'ai' && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-semibold text-[#10B981]">
                <Sparkles className="h-3 w-3" />
                تحليل ذكي
              </span>
            )}

            {meal.overall_confidence && (
              <span
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                  CONFIDENCE_STYLE[meal.overall_confidence] || ''
                }`}
              >
                دقة {meal.overall_confidence}
              </span>
            )}

            {meal.added_fat_grams > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F43F5E]/15 px-2 py-0.5 text-[11px] font-semibold text-[#F43F5E]">
                <Droplets className="h-3 w-3" />+
                <span className="num-tabular">{formatNumber(meal.added_fat_grams, 1)}</span> جم دهون
              </span>
            )}
          </div>

          <h3 className="mt-2 truncate text-base font-bold text-[var(--text)]">
            {meal.name}
          </h3>

          <div className="mt-1 flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Scale className="h-3.5 w-3.5" />
              <span className="num-tabular font-semibold text-[var(--text)]">
                {formatNumber(totalWeight, 0)}
              </span>{' '}
              جم
            </span>
            <span>{meal.meal_items.length} مكونات</span>
          </div>
        </div>

        <div className="text-left">
          <div className="num-tabular text-xl font-extrabold text-[#10B981]">
            {formatNumber(meal.total_calories, 0)}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">سعرة</div>
        </div>
      </div>

      {/* أشرطة الماكروز المختصرة */}
      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg)] p-2.5 text-center">
        <div>
          <div className="text-[10px] font-semibold text-[var(--text-muted)]">
            بروتين
          </div>
          <div className="num-tabular text-sm font-extrabold text-[#3B82F6]">
            {formatNumber(meal.total_protein, 1)}g
          </div>
        </div>
        <div className="border-x border-[var(--border)]">
          <div className="text-[10px] font-semibold text-[var(--text-muted)]">
            كارب
          </div>
          <div className="num-tabular text-sm font-extrabold text-[#F59E0B]">
            {formatNumber(meal.total_carbs, 1)}g
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold text-[var(--text-muted)]">
            دهون
          </div>
          <div className="num-tabular text-sm font-extrabold text-[#F43F5E]">
            {formatNumber(meal.total_fat, 1)}g
          </div>
        </div>
      </div>

      {/* شريط الإجراءات */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg)] hover:text-[var(--text)]"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-4 w-4" />
              إخفاء المكونات
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              عرض المكونات ({meal.meal_items.length})
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveTemplate}
            title="حفظ في الوجبات المحفوظة"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[#10B981]/50 hover:text-[#10B981]"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">حفظ</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(meal)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[#3B82F6]/60 hover:text-[#3B82F6]"
          >
            <Pencil className="h-3.5 w-3.5" />
            تعديل
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-[#F43F5E] px-2.5 py-1.5 text-xs font-bold text-white"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-[var(--border)] px-2 py-1.5 text-xs text-[var(--text-muted)]"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
              aria-label="حذف الوجبة"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[#F43F5E] transition hover:border-[#F43F5E]/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* تفاصيل المكونات عند التوسيع */}
      {expanded && (
        <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
          {meal.meal_items.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 rounded-xl bg-[var(--bg)] px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[var(--text)]">
                  {item.name}{' '}
                  <span className="num-tabular font-bold text-[#10B981]">
                    ({formatNumber(item.grams, 1)} جم)
                  </span>
                </div>
                {item.confidence_note && (
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {item.confidence_note}
                  </p>
                )}
              </div>
              <div className="num-tabular shrink-0 text-left text-[11px] text-[var(--text-muted)]">
                <div className="font-bold text-[var(--text)]">
                  {formatNumber(item.calories, 0)} سعرة
                </div>
                <div>
                  P {formatNumber(item.protein, 1)} • C {formatNumber(item.carbs, 1)} • F{' '}
                  {formatNumber(item.fat, 1)}
                </div>
              </div>
            </div>
          ))}

          {meal.added_fat_grams > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#F43F5E]">
              <span className="font-semibold">دهون / زيت طبخ مضاف</span>
              <span className="num-tabular font-bold">
                {formatNumber(meal.added_fat_grams, 1)} جم (
                {formatNumber(meal.added_fat_grams * 9, 0)} سعرة)
              </span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
