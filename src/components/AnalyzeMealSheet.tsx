'use client';

import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  PenLine,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { createClientItemId } from '@/lib/nutrition';
import type { AnalyzeMealResponse, MealDraft, MealType } from '@/types/nutrition';

interface AnalyzeMealSheetProps {
  selectedDate: string;
  geminiConfigured: boolean;
  onDraftReady: (draft: MealDraft) => void;
}

function guessDefaultMealType(): MealType {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'فطور';
  if (hour >= 11 && hour < 17) return 'غداء';
  if (hour >= 17 && hour < 22) return 'عشاء';
  return 'سناك';
}

async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('تنسيق الصورة غير مدعوم.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const rawBase64 = dataUrl.split(',')[1] || '';
          resolve({
            base64: rawBase64,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.84);
        const base64 = compressedUrl.split(',')[1] || '';
        resolve({
          base64,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function AnalyzeMealSheet({
  selectedDate,
  geminiConfigured,
  onDraftReady,
}: AnalyzeMealSheetProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [hint, setHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToBase64(file);
      setPreviewUrl(compressed.previewUrl);
      setImageBase64(compressed.base64);
      setMimeType(compressed.mimeType);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة.'
      );
    }
  }

  function clearImage() {
    setPreviewUrl(null);
    setImageBase64(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  }

  async function handleAnalyze() {
    if (!imageBase64 && !hint.trim()) {
      setError('أرفق صورة للوجبة أو اكتب وصفاً لها ليتم تحليلها.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          hint: hint.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'تعذر تحليل الوجبة عبر Gemini.');
      }

      const parsed = data as AnalyzeMealResponse;
      onDraftReady({
        log_date: selectedDate,
        name: parsed.meal_title || 'وجبة محللة',
        meal_type: guessDefaultMealType(),
        added_fat_grams: 0,
        overall_confidence: parsed.overall_confidence || 'متوسطة',
        source: 'ai',
        notes: hint.trim(),
        items: parsed.items.map((item) => ({
          id: createClientItemId(),
          name: item.name,
          grams: item.estimated_grams,
          min_grams: item.min_grams,
          max_grams: item.max_grams,
          calories_per_100g: item.calories_per_100g,
          protein_per_100g: item.protein_per_100g,
          carbs_per_100g: item.carbs_per_100g,
          fat_per_100g: item.fat_per_100g,
          confidence_note: item.confidence_note,
        })),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تحليل الوجبة.'
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function handleStartManual() {
    onDraftReady({
      log_date: selectedDate,
      name: '',
      meal_type: guessDefaultMealType(),
      added_fat_grams: 0,
      overall_confidence: null,
      source: 'manual',
      notes: '',
      items: [],
    });
  }

  return (
    <section className="space-y-4">
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#10B981]">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[var(--text)]">
              تحليل الوجبة بالذكاء الاصطناعي
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              صوّر وجبتك أو اكتب وصفها وسيفصّل Gemini 3.5 Flash Lite كل مكون بدقة
            </p>
          </div>
        </div>

        {!geminiConfigured && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs leading-relaxed text-[#F59E0B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              مفتاح <code className="font-mono font-bold">GEMINI_API_KEY</code>{' '}
              غير مضبوط في <code className="font-mono">.env.local</code>. يمكنك
              إضافته لتفعيل التحليل الذكي، أو استخدام الإدخال اليدوي أدناه مباشرة.
            </span>
          </div>
        )}

        {/* منطقة معاينة أو اختيار الصورة */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files?.[0])}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files?.[0])}
        />

        {previewUrl ? (
          <div className="relative mt-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
            <img
              src={previewUrl}
              alt="معاينة الوجبة"
              className="max-h-72 w-full object-contain"
            />
            <button
              type="button"
              onClick={clearImage}
              className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-xl bg-[#0F172A]/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm"
            >
              <Trash2 className="h-3.5 w-3.5 text-[#F43F5E]" />
              إزالة
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#10B981]/50 bg-[#10B981]/5 px-4 py-6 text-center transition hover:bg-[#10B981]/10 active:scale-[0.98]"
            >
              <Camera className="h-7 w-7 text-[#10B981]" />
              <span className="text-sm font-bold text-[var(--text)]">
                التقاط صورة
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                كاميرا الجوال مباشرة
              </span>
            </button>

            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-6 text-center transition hover:border-[#10B981]/50 active:scale-[0.98]"
            >
              <ImagePlus className="h-7 w-7 text-[#3B82F6]" />
              <span className="text-sm font-bold text-[var(--text)]">
                اختيار من الصور
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                معرض الصور أو ملف
              </span>
            </button>
          </div>
        )}

        {/* حقل وصف / ملاحظة */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
            وصف الوجبة أو ملاحظة مساعدة (اختياري مع الصورة، أو اكتب الوجبة مباشرة)
          </label>
          <textarea
            rows={3}
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder="مثال: صحن كبسة دجاج مشوي مع 180 جم رز، أو: بيضتان مسلوقتان مع خبز أسمر وجبن..."
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--text)] placeholder:text-xs placeholder:text-[var(--text-muted)] focus:border-[#10B981] focus:outline-none"
          />
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs font-semibold text-[#F43F5E]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={analyzing || (!imageBase64 && !hint.trim())}
          onClick={handleAnalyze}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] py-3.5 text-sm font-extrabold text-[#0F172A] shadow-lg shadow-[#10B981]/20 transition hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>جارٍ تفصيل المكونات والأوزان...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              <span>تحليل الوجبة ومراجعة المكونات</span>
            </>
          )}
        </button>
      </div>

      {/* خيار الإدخال اليدوي المباشر */}
      <button
        type="button"
        onClick={handleStartManual}
        className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 text-right transition hover:border-[#10B981]/50"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg)] text-[#3B82F6]">
            <PenLine className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-extrabold text-[var(--text)]">
              إضافة وجبة يدوياً بدون تحليل صورة
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              اختر من المكونات الشائعة أو أدخل القيم الغذائية يدوياً
            </div>
          </div>
        </div>
        <span className="rounded-xl bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[#10B981]">
          بدء
        </span>
      </button>
    </section>
  );
}
