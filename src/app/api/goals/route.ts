import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/server-auth';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { DEFAULT_GOALS, round1, sanitizeNonNegative } from '@/lib/nutrition';

export async function GET() {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      !process.env.GEMINI_API_KEY.includes('your-google-gemini-api-key')
  );

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      goals: DEFAULT_GOALS,
      supabaseConfigured: false,
      geminiConfigured,
    });
  }

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('daily_goals')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      const { data: inserted, error: insertError } = await supabase
        .from('daily_goals')
        .upsert(DEFAULT_GOALS, { onConflict: 'id' })
        .select('*')
        .single();

      if (insertError) {
        return NextResponse.json({
          goals: DEFAULT_GOALS,
          supabaseConfigured: true,
          geminiConfigured,
        });
      }

      return NextResponse.json({
        goals: inserted,
        supabaseConfigured: true,
        geminiConfigured,
      });
    }

    return NextResponse.json({
      goals: {
        id: data.id,
        calories_goal: Number(data.calories_goal),
        protein_goal: Number(data.protein_goal),
        carbs_goal: Number(data.carbs_goal),
        fat_goal: Number(data.fat_goal),
        updated_at: data.updated_at,
      },
      supabaseConfigured: true,
      geminiConfigured,
    });
  } catch (error) {
    console.error('GET /api/goals error:', error);
    return NextResponse.json(
      { error: 'تعذر جلب الأهداف اليومية من قاعدة البيانات.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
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
    const calories_goal = round1(
      Math.max(100, sanitizeNonNegative(body?.calories_goal, DEFAULT_GOALS.calories_goal))
    );
    const protein_goal = round1(
      sanitizeNonNegative(body?.protein_goal, DEFAULT_GOALS.protein_goal)
    );
    const carbs_goal = round1(
      sanitizeNonNegative(body?.carbs_goal, DEFAULT_GOALS.carbs_goal)
    );
    const fat_goal = round1(
      sanitizeNonNegative(body?.fat_goal, DEFAULT_GOALS.fat_goal)
    );

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('daily_goals')
      .upsert(
        {
          id: 'default',
          calories_goal,
          protein_goal,
          carbs_goal,
          fat_goal,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      goals: {
        id: data.id,
        calories_goal: Number(data.calories_goal),
        protein_goal: Number(data.protein_goal),
        carbs_goal: Number(data.carbs_goal),
        fat_goal: Number(data.fat_goal),
        updated_at: data.updated_at,
      },
    });
  } catch (error) {
    console.error('PUT /api/goals error:', error);
    return NextResponse.json(
      { error: 'تعذر حفظ الأهداف اليومية.' },
      { status: 500 }
    );
  }
}
