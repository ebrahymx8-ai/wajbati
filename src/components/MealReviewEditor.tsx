'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { COMMON_FOOD_PRESETS } from '@/lib/food-presets';
import {
  calculateItemMacros,
  calculateMealTotals,
  createClientItemId,
  formatNumber,
  MEAL_TYPES,
  sanitizeNonNegative,
} from '@/lib/nutrition';
import type { MealDraft, MealItemDraft, MealType } from '@/types/nutrition';

interface MealReviewEditorProps {
  initialDraft: MealDraft;
  isEditing: boolean;
  onClose: () => void;
  onSave: (draft: MealDraft, saveAsTemplate: boolean) => Promise<void>;
}

const FAT_QUICK_OPTIONS = [
  { label: 'بدون دهون إضافية', grams: 0, sub: '0 سعرة' },
  { label: 'ملعقة صغيرة', grams: 5, sub: '5 جم • 45 سعرة' },
  { label: 'ملعقة كبيرة', grams: 15, sub: '15 جم • 135 سعرة' },
];

export function MealReviewEditor({
  initialDraft,
  isEditing,
  onClose,
  onSave,
}: MealReviewEditorProps) {
  const [name, setName] = useState(initialDraft.name);
  const [mealType, setMealType] = useState<MealType>(initialDraft.meal_type);
  const [logDate, setLogDate] = useState(initialDraft.log_date);
  const [addedFatGrams, setAddedFatGrams] = useState<number>(
    initialDraft.added_fat_grams
  );
  const [addedFatInput, setAddedFatInput] = useState<string>(
    String(initialDraft.added_fat_grams)
  );
  const [items, setItems] = useState<MealItemDraft[]>(initialDraft.items);
  const [notes, setNotes] = useState(initialDraft.notes || '');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  const [expandedMacroIds, setExpandedMacroIds] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemGrams, setNewItemGrams] = useState('100');
  const [newItemCal, setNewItemCal] = useState('150');
  const [newItemProt, setNewItemProt] = useState('10');
  const [newItemCarb, setNewItemCarb] = useState('15');
  const [newItemFat, setNewItemFat] = useState('5');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(
    () => calculateMealTotals(items, addedFatGrams),
    [items, addedFatGrams]
  );

  const totalFoodWeight = useMemo(
    () =>
      items.reduce((acc, it) => acc + sanitizeNonNegative(it.grams, 0), 0) +
      sanitizeNonNegative(addedFatGrams, 0),
    [items, addedFatGrams]
  );

  function updateItem(id: string, patch: Partial<MealItemDraft>) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSelectFatPreset(grams: number) {
    setAddedFatGrams(grams);
    setAddedFatInput(String(grams));
  }

  function handleFatInputChange(raw: string) {
    setAddedFatInput(raw);
    if (raw.trim() === '') {
      setAddedFatGrams(0);
      return;
    }
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setAddedFatGrams(parsed);
    }
  }

  function handleAddPreset(preset: (typeof COMMON_FOOD_PRESETS)[number]) {
    const item: MealItemDraft = {
      id: createClientItemId(),
      name: preset.name,
      grams: preset.default_grams,
      min_grams: null,
      max_grams: null,
      calories_per_100g: preset.calories_per_100g,
      protein_per_100g: preset.protein_per_100g,
      carbs_per_100g: preset.carbs_per_100g,
      fat_per_100g: preset.fat_per_100g,
      confidence_note: 'مضاف من القائمة السريعة — يمكنك تعديل الوزن بالجرام.',
    };
    setItems((prev) => [...prev, item]);
    setShowAddForm(false);
  }

  function handleAddCustomItem() {
    if (!newItemName.trim()) {
      setError('يرجى كتابة اسم المكون الجديد.');
      return;
    }
    const item: MealItemDraft = {
      id: createClientItemId(),
      name: newItemName.trim(),
      grams: sanitizeNonNegative(newItemGrams, 100),
      min_grams: null,
      max_grams: null,
      calories_per_100g: sanitizeNonNegative(newItemCal, 0),
      protein_per_100g: sanitizeNonNegative(newItemProt, 0),
      carbs_per_100g: sanitizeNonNegative(newItemCarb, 0),
      fat_per_100g: sanitizeNonNegative(newItemFat, 0),
      confidence_note: 'مكون مضاف يدوياً.',
    };
    setItems((prev) => [...prev, item]);
    setNewItemName('');
    setNewItemGrams('100');
    setShowAddForm(false);
    setError(null);
  }

  async function handleSubmit() {
    setError(null);
    if (!name.trim()) {
      setError('يرجى كتابة اسم الوجبة.');
      return;
    }
    if (items.length === 0 && addedFatGrams <= 0) {
      setError('أضف مكوناً واحداً على الأقل قبل الحفظ.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          id: initialDraft.id,
          log_date: logDate,
          name: name.trim(),
          meal_type: mealType,
          added_fat_grams: sanitizeNonNegative(addedFatGrams, 0),
          overall_confidence: initialDraft.overall_confidence,
          source: initialDraft.source,
          notes: notes.trim(),
          items,
        },
        saveAsTemplate
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر حفظ الوجبة. حاول مرة أخرى.'
      );
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)]">
      {/* رأس الصفحة الثابت */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--card)]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[var(--text)]">
              {isEditing ? 'تعديل الوجبة المسجلة' : 'مراجعة وتعديل الوجبة قبل الحفظ'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              اضبط الوزن بالجرام والدهون المضافة للحصول على أدق نتيجة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* المحتوى القابل للتمرير */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-36">
        <div className="mx-auto max-w-2xl space-y-4">
          {/* تحذير الدقة */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 text-xs leading-relaxed text-[#F59E0B]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong className="font-bold">تنبيه دقة التقدير:</strong> التقدير
              البصري بالذكاء الاصطناعي تقريبي فقط (خاصة لأعماق الصحون وزيوت
              الطبخ). التعديل اليدوي للوزن بالجرام والدهون المضافة هو المرجع الأدق.
            </div>
          </div>

          {/* شريط الإجمالي اللحظي */}
          <div className="sticky top-0 z-10 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3.5 shadow-md">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  السعرات
                </div>
                <div className="num-tabular text-lg font-extrabold text-[#10B981]">
                  {formatNumber(totals.total_calories, 0)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  بروتين
                </div>
                <div className="num-tabular text-lg font-extrabold text-[#3B82F6]">
                  {formatNumber(totals.total_protein, 1)}g
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  كارب
                </div>
                <div className="num-tabular text-lg font-extrabold text-[#F59E0B]">
                  {formatNumber(totals.total_carbs, 1)}g
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  دهون
                </div>
                <div className="num-tabular text-lg font-extrabold text-[#F43F5E]">
                  {formatNumber(totals.total_fat, 1)}g
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Scale className="h-3.5 w-3.5" />
                الوزن الإجمالي:{' '}
                <strong className="num-tabular text-[var(--text)]">
                  {formatNumber(totalFoodWeight, 1)} جم
                </strong>
              </span>
              {initialDraft.overall_confidence && (
                <span className="inline-flex items-center gap-1 text-[#10B981]">
                  <Sparkles className="h-3.5 w-3.5" />
                  ثقة التحليل: {initialDraft.overall_confidence}
                </span>
              )}
            </div>
          </div>

          {/* بيانات الوجبة الأساسية */}
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                اسم الوجبة
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: صدر دجاج مشوي مع أرز"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text)] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                  تصنيف الوجبة
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {MEAL_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setMealType(type)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        mealType === type
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                  تاريخ التسجيل
                </label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="num-tabular w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* قسم التحكم بالدهون المضافة (زيت / زبدة / سمن) */}
          <div className="rounded-2xl border border-[#F43F5E]/40 bg-[var(--card)] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F43F5E]/15 text-[#F43F5E]">
                  <Droplets className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--text)]">
                    الدهون المضافة (زيت الطبخ / سمن / زبدة)
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    يُحتسب كل 1 جم دهون = 9 سعرات حرارية وتُحدّث النتائج فوراً
                  </p>
                </div>
              </div>
              <div className="num-tabular text-left">
                <div className="text-sm font-extrabold text-[#F43F5E]">
                  +{formatNumber(totals.addedFatGrams, 1)} جم
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  +{formatNumber(totals.addedFatCalories, 0)} سعرة
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {FAT_QUICK_OPTIONS.map((opt) => {
                const active = Math.abs(addedFatGrams - opt.grams) < 0.01;
                return (
                  <button
                    key={opt.grams}
                    type="button"
                    onClick={() => handleSelectFatPreset(opt.grams)}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      active
                        ? 'border-[#F43F5E] bg-[#F43F5E]/15 text-[#F43F5E]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[#F43F5E]/40'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] opacity-80">{opt.sub}</div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label className="shrink-0 text-xs font-semibold text-[var(--text-muted)]">
                أو أدخل الوزن يدوياً (جم):
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                value={addedFatInput}
                onChange={(e) => handleFatInputChange(e.target.value)}
                className="num-tabular w-28 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-center text-sm font-bold text-[#F43F5E] focus:border-[#F43F5E] focus:outline-none"
              />
              <span className="text-xs text-[var(--text-muted)]">جم دهون</span>
            </div>
          </div>

          {/* قائمة المكونات */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[var(--text)]">
                مكونات الوجبة ({items.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981]/15 px-3 py-1.5 text-xs font-bold text-[#10B981] transition hover:bg-[#10B981]/25"
              >
                <Plus className="h-4 w-4" />
                إضافة مكون جديد
              </button>
            </div>

            {/* نموذج إضافة مكون جديد */}
            {showAddForm && (
              <div className="space-y-3 rounded-2xl border border-[#10B981]/40 bg-[var(--card)] p-4">
                <div>
                  <div className="mb-2 text-xs font-bold text-[var(--text-muted)]">
                    اختيار سريع لمكون شائع:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_FOOD_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => handleAddPreset(preset)}
                        className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[#10B981] hover:text-[#10B981]"
                      >
                        + {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[var(--border)] pt-3">
                  <div className="mb-2 text-xs font-bold text-[var(--text-muted)]">
                    أو إدخال مكون مخصص (القيم لكل 100 جم):
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="اسم المكون"
                      className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[#10B981] focus:outline-none"
                    />
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)]">
                        الوزن (جم)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={newItemGrams}
                        onChange={(e) => setNewItemGrams(e.target.value)}
                        className="num-tabular mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#10B981]">
                        سعرات / 100 جم
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={newItemCal}
                        onChange={(e) => setNewItemCal(e.target.value)}
                        className="num-tabular mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#3B82F6]">
                        بروتين / 100 جم
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={newItemProt}
                        onChange={(e) => setNewItemProt(e.target.value)}
                        className="num-tabular mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#F59E0B]">
                        كارب / 100 جم
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={newItemCarb}
                        onChange={(e) => setNewItemCarb(e.target.value)}
                        className="num-tabular mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#F43F5E]">
                        دهون / 100 جم
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={newItemFat}
                        onChange={(e) => setNewItemFat(e.target.value)}
                        className="num-tabular mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--text)]"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={handleAddCustomItem}
                        className="w-full rounded-xl bg-[#10B981] py-2 text-xs font-bold text-[#0F172A]"
                      >
                        إضافة للوجبة
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {items.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] p-6 text-center text-sm text-[var(--text-muted)]">
                لا توجد مكونات حالياً. اضغط على &quot;إضافة مكون جديد&quot; أعلاه.
              </div>
            )}

            {items.map((item) => {
              const calc = calculateItemMacros(item);
              const showMacroEdit = Boolean(expandedMacroIds[item.id]);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateItem(item.id, { name: e.target.value })}
                      className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-1 py-0.5 text-sm font-extrabold text-[var(--text)] focus:border-[var(--border)] focus:bg-[var(--bg)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="حذف المكون"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[#F43F5E]/15 hover:text-[#F43F5E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* حقل الوزن المباشر بالجرام + المدى التقديري */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-[var(--text-muted)]">
                        الوزن:
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={item.grams === 0 ? '' : item.grams}
                        placeholder="0"
                        onChange={(e) => {
                          const val = e.target.value;
                          updateItem(item.id, {
                            grams: val === '' ? 0 : sanitizeNonNegative(val, 0),
                          });
                        }}
                        className="num-tabular w-24 rounded-xl border border-[#10B981]/50 bg-[var(--bg)] px-2.5 py-2 text-center text-base font-extrabold text-[#10B981] focus:border-[#10B981] focus:outline-none"
                      />
                      <span className="text-xs font-bold text-[var(--text-muted)]">
                        جم
                      </span>
                    </div>

                    <div className="num-tabular flex items-center gap-2.5 text-xs">
                      <span className="font-extrabold text-[#10B981]">
                        {formatNumber(calc.calories, 0)} سعرة
                      </span>
                      <span className="text-[#3B82F6]">
                        P {formatNumber(calc.protein, 1)}
                      </span>
                      <span className="text-[#F59E0B]">
                        C {formatNumber(calc.carbs, 1)}
                      </span>
                      <span className="text-[#F43F5E]">
                        F {formatNumber(calc.fat, 1)}
                      </span>
                    </div>
                  </div>

                  {/* المدى التقديري (min_grams - max_grams) */}
                  {item.min_grams !== null && item.max_grams !== null && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-[var(--text-muted)]">
                        المدى التقديري:{' '}
                        <strong className="num-tabular text-[var(--text)]">
                          {formatNumber(item.min_grams, 0)} -{' '}
                          {formatNumber(item.max_grams, 0)} جم
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.id, { grams: item.min_grams ?? item.grams })
                        }
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                      >
                        الأدنى ({formatNumber(item.min_grams, 0)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.id, { grams: item.max_grams ?? item.grams })
                        }
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                      >
                        الأقصى ({formatNumber(item.max_grams, 0)})
                      </button>
                    </div>
                  )}

                  {item.confidence_note && (
                    <p className="mt-2 rounded-xl bg-[var(--bg)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {item.confidence_note}
                    </p>
                  )}

                  {/* تعديل القيم لكل 100 جم */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMacroIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    {showMacroEdit ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        إخفاء القيم لكل 100 جم
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        تعديل القيم لكل 100 جم
                      </>
                    )}
                  </button>

                  {showMacroEdit && (
                    <div className="mt-2 grid grid-cols-4 gap-2 border-t border-[var(--border)] pt-2.5">
                      <div>
                        <label className="text-[10px] text-[#10B981]">سعرة/100</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          value={item.calories_per_100g}
                          onChange={(e) =>
                            updateItem(item.id, {
                              calories_per_100g: sanitizeNonNegative(e.target.value, 0),
                            })
                          }
                          className="num-tabular mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#3B82F6]">بروتين/100</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          value={item.protein_per_100g}
                          onChange={(e) =>
                            updateItem(item.id, {
                              protein_per_100g: sanitizeNonNegative(e.target.value, 0),
                            })
                          }
                          className="num-tabular mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#F59E0B]">كارب/100</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          value={item.carbs_per_100g}
                          onChange={(e) =>
                            updateItem(item.id, {
                              carbs_per_100g: sanitizeNonNegative(e.target.value, 0),
                            })
                          }
                          className="num-tabular mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#F43F5E]">دهون/100</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          value={item.fat_per_100g}
                          onChange={(e) =>
                            updateItem(item.id, {
                              fat_per_100g: sanitizeNonNegative(e.target.value, 0),
                            })
                          }
                          className="num-tabular mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-bold text-[var(--text)]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ملاحظات + حفظ كوجبة محفوظة */}
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                ملاحظات إضافية (اختياري)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: مشوي بدون جلد، قياس بعد الطبخ"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => setSaveAsTemplate((prev) => !prev)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                  saveAsTemplate
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <BookmarkCheck className="h-4 w-4" />
                  حفظ أيضاً في &quot;الوجبات المحفوظة&quot; لاستدعائها لاحقاً بضغطة زر
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                    saveAsTemplate
                      ? 'border-[#10B981] bg-[#10B981] text-[#0F172A]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  {saveAsTemplate && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-xs font-semibold text-[#F43F5E]">
              {error}
            </div>
          )}
        </div>
      </div>

      {/* شريط الحفظ السفلي */}
      <footer className="sticky bottom-0 z-20 border-t border-[var(--border)] bg-[var(--card)]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm font-bold text-[var(--text-muted)]"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#10B981] py-3 text-sm font-extrabold text-[#0F172A] shadow-lg shadow-[#10B981]/20 transition hover:bg-[#34D399] disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جارٍ الحفظ...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>
                  {isEditing ? 'حفظ التعديلات' : 'اعتماد وحفظ الوجبة في السجل'}
                </span>
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
