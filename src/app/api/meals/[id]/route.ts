import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/server-auth';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  calculateMealTotals,
  MEAL_TYPES,
  sanitizeNonNegative,
} from '@/lib/nutrition';
import type { ConfidenceLevel, MealItemDraft, MealType } from '@/types/nutrition';

function normalizeMealType(value: unknown): MealType {
  return MEAL_TYPES.includes(value as MealType) ? (value as MealType) : 'غداء';
}

function normalizeConfidence(value: unknown): ConfidenceLevel | null {
  if (value === 'عالية' || value === 'متوسطة' || value === 'منخفضة') {
    return value;
  }
  return null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'قاعدة بيانات Supabase غير مضبوطة بعد.' },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('meals')
      .select('*, meal_items(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'الوجبة غير موجودة.' }, { status: 404 });
    }

    return NextResponse.json({
      meal: {
        ...data,
        added_fat_grams: Number(data.added_fat_grams),
        total_calories: Number(data.total_calories),
        total_protein: Number(data.total_protein),
        total_carbs: Number(data.total_carbs),
        total_fat: Number(data.total_fat),
        meal_items: Array.isArray(data.meal_items)
          ? [...data.meal_items].sort(
              (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
            )
          : [],
      },
    });
  } catch (error) {
    console.error('GET /api/meals/[id] error:', error);
    return NextResponse.json({ error: 'تعذر جلب الوجبة.' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'قاعدة بيانات Supabase غير مضبوطة بعد.' },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!name) {
      return NextResponse.json(
        { error: 'يرجى كتابة اسم الوجبة.' },
        { status: 400 }
      );
    }

    const rawItems: MealItemDraft[] = Array.isArray(body?.items)
      ? body.items
          .filter((item: MealItemDraft) => item && typeof item.name === 'string' && item.name.trim())
          .map((item: MealItemDraft) => ({
            id: typeof item.id === 'string' ? item.id : '',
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

    if (totals.calculatedItems.length === 0 && totals.addedFatGrams <= 0) {
      return NextResponse.json(
        { error: 'يرجى إبقاء مكون واحد على الأقل في الوجبة.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    const updatePayload: Record<string, unknown> = {
      name,
      meal_type: normalizeMealType(body?.meal_type),
      added_fat_grams: totals.addedFatGrams,
      total_calories: totals.total_calories,
      total_protein: totals.total_protein,
      total_carbs: totals.total_carbs,
      total_fat: totals.total_fat,
      overall_confidence: normalizeConfidence(body?.overall_confidence),
      notes:
        typeof body?.notes === 'string' && body.notes.trim()
          ? body.notes.trim()
          : null,
    };

    if (
      typeof body?.log_date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(body.log_date)
    ) {
      updatePayload.log_date = body.log_date;
    }

    const { data: updatedMeal, error: updateError } = await supabase
      .from('meals')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    if (updateError || !updatedMeal) {
      return NextResponse.json(
        { error: updateError?.message || 'تعذر تحديث الوجبة.' },
        { status: 500 }
      );
    }

    const { error: deleteItemsError } = await supabase
      .from('meal_items')
      .delete()
      .eq('meal_id', id);

    if (deleteItemsError) {
      return NextResponse.json(
        { error: deleteItemsError.message },
        { status: 500 }
      );
    }

    let insertedItems: unknown[] = [];
    if (totals.calculatedItems.length > 0) {
      const itemsToInsert = totals.calculatedItems.map((item, idx) => ({
        meal_id: id,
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
        return NextResponse.json({ error: itemsError.message }, { status: 500 });
      }
      insertedItems = itemsData || [];
    }

    return NextResponse.json({
      meal: {
        ...updatedMeal,
        meal_items: insertedItems,
      },
    });
  } catch (error) {
    console.error('PATCH /api/meals/[id] error:', error);
    return NextResponse.json(
      { error: 'تعذر تعديل الوجبة.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'قاعدة بيانات Supabase غير مضبوطة بعد.' },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('meals').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/meals/[id] error:', error);
    return NextResponse.json(
      { error: 'تعذر حذف الوجبة.' },
      { status: 500 }
    );
  }
}
