'use client';

import { Flame } from 'lucide-react';
import { formatNumber } from '@/lib/nutrition';
import type { DailyGoals } from '@/types/nutrition';

interface MacroSummaryCardProps {
  goals: DailyGoals;
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    totalWeightGrams: number;
  };
}

function clampPercent(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.max(0, (value / goal) * 100));
}

export function MacroSummaryCard({ goals, consumed }: MacroSummaryCardProps) {
  const remainingCal = goals.calories_goal - consumed.calories;
  const calPct = clampPercent(consumed.calories, goals.calories_goal);
  const isOverCal = remainingCal < 0;

  const macroCards = [
    {
      label: 'البروتين',
      unit: 'جم',
      color: '#3B82F6',
      consumed: consumed.protein,
      goal: goals.protein_goal,
      remaining: goals.protein_goal - consumed.protein,
    },
    {
      label: 'الكربوهيدرات',
      unit: 'جم',
      color: '#F59E0B',
      consumed: consumed.carbs,
      goal: goals.carbs_goal,
      remaining: goals.carbs_goal - consumed.carbs,
    },
    {
      label: 'الدهون',
      unit: 'جم',
      color: '#F43F5E',
      consumed: consumed.fat,
      goal: goals.fat_goal,
      remaining: goals.fat_goal - consumed.fat,
    },
  ];

  return (
    <section className="space-y-3">
      {/* بطاقة السعرات الحرارية الرئيسية */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#10B981]/15 text-[#10B981]">
                <Flame className="h-4 w-4" />
              </span>
              <span>السعرات الحرارية</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className="num-tabular text-4xl font-extrabold tracking-tight"
                style={{ color: isOverCal ? '#F43F5E' : '#10B981' }}
              >
                {formatNumber(Math.abs(remainingCal), 0)}
              </span>
              <span className="text-sm font-semibold text-[var(--text-muted)]">
                {isOverCal ? 'سعرة زائدة عن الهدف' : 'سعرة متبقية'}
              </span>
            </div>
          </div>

          <div className="text-left">
            <div className="text-xs text-[var(--text-muted)]">المستهلك / الهدف</div>
            <div className="num-tabular mt-1 text-base font-bold text-[var(--text)]">
              <span className="text-[#10B981]">{formatNumber(consumed.calories, 0)}</span>
              <span className="mx-1 text-[var(--text-muted)]">/</span>
              <span>{formatNumber(goals.calories_goal, 0)}</span>
            </div>
            {consumed.totalWeightGrams > 0 && (
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                الوزن الكلي:{' '}
                <span className="num-tabular font-semibold text-[var(--text)]">
                  {formatNumber(consumed.totalWeightGrams, 0)}
                </span>{' '}
                جم
              </div>
            )}
          </div>
        </div>

        {/* شريط التقدم */}
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--bg)]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${calPct}%`,
              backgroundColor: isOverCal ? '#F43F5E' : '#10B981',
            }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            نسبة الإنجاز:{' '}
            <span className="num-tabular font-bold text-[var(--text)]">
              {Math.round((consumed.calories / Math.max(1, goals.calories_goal)) * 100)}%
            </span>
          </span>
          <span>الهدف اليومي: {formatNumber(goals.calories_goal, 0)} سعرة</span>
        </div>
      </div>

      {/* بطاقات الماكروز الثلاث */}
      <div className="grid grid-cols-3 gap-2.5">
        {macroCards.map((m) => {
          const pct = clampPercent(m.consumed, m.goal);
          const over = m.remaining < 0;
          return (
            <div
              key={m.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-[var(--text)]">
                  {m.label}
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
              </div>

              <div className="mt-2 flex items-baseline gap-1">
                <span
                  className="num-tabular text-xl font-extrabold"
                  style={{ color: m.color }}
                >
                  {formatNumber(m.consumed, 1)}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  / <span className="num-tabular">{formatNumber(m.goal, 0)}</span> {m.unit}
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: m.color }}
                />
              </div>

              <div className="mt-2 text-[11px] text-[var(--text-muted)]">
                {over ? (
                  <span className="font-semibold text-[#F43F5E]">
                    +<span className="num-tabular">{formatNumber(Math.abs(m.remaining), 1)}</span> زائد
                  </span>
                ) : (
                  <span>
                    متبقي{' '}
                    <span className="num-tabular font-semibold text-[var(--text)]">
                      {formatNumber(m.remaining, 1)}
                    </span>{' '}
                    {m.unit}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
