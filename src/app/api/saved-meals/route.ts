import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/server-auth';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  calculateMealTotals,
  MEAL_TYPES,
  sanitizeNonNegative,
} from '@/lib/nutrition';
import type { MealItemDraft, MealType } from '@/types/nutrition';

function normalizeMealType(value: unknown): MealType {
  return MEAL_TYPES.includes(value as MealType) ? (value as MealType) : 'غداء';
}

export async function GET() {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ savedMeals: [], supabaseConfigured: false });
  }

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('saved_meals')
      .select('*')
      .order('use_count', { ascending: false })
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const savedMeals = (data || []).map((m) => ({
      ...m,
      added_fat_grams: Number(m.added_fat_grams),
      total_calories: Number(m.total_calories),
      total_protein: Number(m.total_protein),
      total_carbs: Number(m.total_carbs),
      total_fat: Number(m.total_fat),
      items: Array.isArray(m.items) ? m.items : [],
    }));

    return NextResponse.json({ savedMeals, supabaseConfigured: true });
  } catch (error) {
    console.error('GET /api/saved-meals error:', error);
    return NextResponse.json(
      { error: 'تعذر جلب الوجبات المحفوظة.' },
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
    if (!name) {
      return NextResponse.json(
        { error: 'يرجى كتابة اسم الوجبة المحفوظة.' },
        { status: 400 }
      );
    }

    const rawItems: MealItemDraft[] = Array.isArray(body?.items)
      ? body.items
          .filter((item: MealItemDraft) => item && typeof item.name === 'string' && item.name.trim())
          .map((item: MealItemDraft, idx: number) => ({
            id: typeof item.id === 'string' && item.id ? item.id : `tpl_${idx}_${Date.now()}`,
            name: item.name.trim(),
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
          }))
      : [];

    const totals = calculateMealTotals(
      rawItems,
      sanitizeNonNegative(body?.added_fat_grams, 0)
    );

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('saved_meals')
      .insert({
        name,
        meal_type: normalizeMealType(body?.meal_type),
        added_fat_grams: totals.addedFatGrams,
        items: rawItems,
        total_calories: totals.total_calories,
        total_protein: totals.total_protein,
        total_carbs: totals.total_carbs,
        total_fat: totals.total_fat,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ savedMeal: data }, { status: 201 });
  } catch (error) {
    console.error('POST /api/saved-meals error:', error);
    return NextResponse.json(
      { error: 'تعذر حفظ الوجبة في المفضلة.' },
      { status: 500 }
    );
  }
}
