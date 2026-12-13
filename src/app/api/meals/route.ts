import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/server-auth';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  calculateMealTotals,
  getTodayDateString,
  MEAL_TYPES,
  sanitizeNonNegative,
} from '@/lib/nutrition';
import type {
  ConfidenceLevel,
  MealItemDraft,
  MealSource,
  MealType,
} from '@/types/nutrition';

function normalizeMealType(value: unknown): MealType {
  return MEAL_TYPES.includes(value as MealType) ? (value as MealType) : 'غداء';
}

function normalizeConfidence(value: unknown): ConfidenceLevel | null {
  if (value === 'عالية' || value === 'متوسطة' || value === 'منخفضة') {
    return value;
  }
  return null;
}

function normalizeSource(value: unknown): MealSource {
  if (value === 'ai' || value === 'saved' || value === 'manual') {
    return value;
  }
  return 'manual';
}

function sanitizeDraftItems(rawItems: unknown): MealItemDraft[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : '',
      name: String(item.name).trim(),
      grams: sanitizeNonNegative(item.grams, 0),
      min_grams:
        item.min_grams === null || item.min_grams === undefined
          ? null
          : sanitizeNonNegative(item.min_grams, 0),
      max_grams:
        item.max_grams === null || item.max_grams === undefined
          ? null
          : sanitizeNonNegative(item.max_grams, 0),
      calories_per_100g: sanitizeNonNegative(item.calories_per_100g, 0),
      protein_per_100g: sanitizeNonNegative(item.protein_per_100g, 0),
      carbs_per_100g: sanitizeNonNegative(item.carbs_per_100g, 0),
      fat_per_100g: sanitizeNonNegative(item.fat_per_100g, 0),
      confidence_note:
        typeof item.confidence_note === 'string' && item.confidence_note.trim()
          ? item.confidence_note.trim()
          : null,
    }));
}

export async function GET(request: NextRequest) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      meals: [],
      supabaseConfigured: false,
    });
  }

  try {
    const dateParam = request.nextUrl.searchParams.get('date');
    const logDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : getTodayDateString();

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('meals')
      .select('*, meal_items(*)')
      .eq('log_date', logDate)
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const meals = (data || []).map((meal) => ({
      ...meal,
      added_fat_grams: Number(meal.added_fat_grams),
      total_calories: Number(meal.total_calories),
      total_protein: Number(meal.total_protein),
      total_carbs: Number(meal.total_carbs),
      total_fat: Number(meal.total_fat),
      meal_items: Array.isArray(meal.meal_items)
        ? [...meal.meal_items]
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
            .map((item) => ({
              ...item,
              grams: Number(item.grams),
              min_grams: item.min_grams !== null ? Number(item.min_grams) : null,
              max_grams: item.max_grams !== null ? Number(item.max_grams) : null,
              calories_per_100g: Number(item.calories_per_100g),
              protein_per_100g: Number(item.protein_per_100g),
              carbs_per_100g: Number(item.carbs_per_100g),
              fat_per_100g: Number(item.fat_per_100g),
              calories: Number(item.calories),
              protein: Number(item.protein),
              carbs: Number(item.carbs),
              fat: Number(item.fat),
            }))
        : [],
    }));

    return NextResponse.json({ meals, supabaseConfigured: true });
  } catch (error) {
    console.error('GET /api/meals error:', error);
    return NextResponse.json(
      { error: 'تعذر جلب سجل الوجبات.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'قاعدة بيانات Supabase غير مضبوطة بعد.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const log_date =
      typeof body?.log_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.log_date)
        ? body.log_date
        : getTodayDateString();
    const meal_type = normalizeMealType(body?.meal_type);
    const overall_confidence = normalizeConfidence(body?.overall_confidence);
    const source = normalizeSource(body?.source);
    const notes =
      typeof body?.notes === 'string' && body.notes.trim()
        ? body.notes.trim()
        : null;
    const saveAsTemplate = Boolean(body?.saveAsTemplate);

    const items = sanitizeDraftItems(body?.items);
    const totals = calculateMealTotals(items, sanitizeNonNegative(body?.added_fat_grams, 0));

    if (!name) {
      return NextResponse.json(
        { error: 'يرجى كتابة اسم الوجبة.' },
        { status: 400 }
      );
    }

    if (totals.calculatedItems.length === 0 && totals.addedFatGrams <= 0) {
      return NextResponse.json(
        { error: 'يرجى إضافة مكون واحد على الأقل قبل حفظ الوجبة.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    const { data: createdMeal, error: mealError } = await supabase
      .from('meals')
      .insert({
        log_date,
        name,
        meal_type,
        added_fat_grams: totals.addedFatGrams,
        total_calories: totals.total_calories,
        total_protein: totals.total_protein,
        total_carbs: totals.total_carbs,
        total_fat: totals.total_fat,
        overall_confidence,
        source,
        notes,
      })
      .select('*')
      .single();

    if (mealError || !createdMeal) {
      return NextResponse.json(
        { error: mealError?.message || 'تعذر حفظ الوجبة.' },
        { status: 500 }
      );
    }

    let insertedItems: unknown[] = [];
    if (totals.calculatedItems.length > 0) {
      const itemsToInsert = totals.calculatedItems.map((item, idx) => ({
        meal_id: createdMeal.id,
        sort_order: idx,
        name: item.name,
        grams: item.grams,
        min_grams: item.min_grams,
        max_grams: item.max_grams,
        calories_per_100g: item.calories_per_100g,
        protein_per_100g: item.protein_per_100g,
        carbs_per_100g: item.carbs_per_100g,
        fat_per_100g: item.fat_per_100g,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        confidence_note: item.confidence_note,
      }));

      const { data: itemsData, error: itemsError } = await supabase
        .from('meal_items')
        .insert(itemsToInsert)
        .select('*');

      if (itemsError) {
        await supabase.from('meals').delete().eq('id', createdMeal.id);
        return NextResponse.json({ error: itemsError.message }, { status: 500 });
      }
      insertedItems = itemsData || [];
    }

    let savedTemplate = null;
    if (saveAsTemplate) {
      const templateItems = totals.calculatedItems.map((item, idx) => ({
        id: `tpl_${idx}_${Date.now()}`,
        name: item.name,
        grams: item.grams,
        min_grams: item.min_grams,
        max_grams: item.max_grams,
        calories_per_100g: item.calories_per_100g,
        protein_per_100g: item.protein_per_100g,
        carbs_per_100g: item.carbs_per_100g,
        fat_per_100g: item.fat_per_100g,
        confidence_note: item.confidence_note,
      }));

      const { data: tplData } = await supabase
        .from('saved_meals')
        .insert({
          name,
          meal_type,
          added_fat_grams: totals.addedFatGrams,
          items: templateItems,
          total_calories: totals.total_calories,
          total_protein: totals.total_protein,
          total_carbs: totals.total_carbs,
          total_fat: totals.total_fat,
        })
        .select('*')
        .single();
      savedTemplate = tplData || null;
    }

    return NextResponse.json(
      {
        meal: {
          ...createdMeal,
          meal_items: insertedItems,
        },
        savedTemplate,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/meals error:', error);
    return NextResponse.json(
      { error: 'تعذر حفظ الوجبة في السجل اليومي.' },
      { status: 500 }
    );
  }
}
