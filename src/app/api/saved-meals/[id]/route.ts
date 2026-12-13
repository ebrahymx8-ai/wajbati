import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/server-auth';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export async function PATCH(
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
    const { data: existing } = await supabase
      .from('saved_meals')
      .select('use_count')
      .eq('id', id)
      .maybeSingle();

    const nextCount = (existing?.use_count ?? 0) + 1;
    const { data, error } = await supabase
      .from('saved_meals')
      .update({ use_count: nextCount })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ savedMeal: data });
  } catch (error) {
    console.error('PATCH /api/saved-meals/[id] error:', error);
    return NextResponse.json(
      { error: 'تعذر تحديث عداد الاستخدام.' },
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
    const { error } = await supabase.from('saved_meals').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/saved-meals/[id] error:', error);
    return NextResponse.json(
      { error: 'تعذر حذف الوجبة المحفوظة.' },
      { status: 500 }
    );
  }
}
