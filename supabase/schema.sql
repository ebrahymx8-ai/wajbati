-- ============================================================================
-- وجباتي (Wajbati) - Supabase PostgreSQL Schema
-- ============================================================================

create extension if not exists "pgcrypto";

-- دالة تحديث حقل updated_at تلقائياً
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. جدول الأهداف اليومية (daily_goals)
create table if not exists public.daily_goals (
  id text primary key default 'default',
  calories_goal numeric(10, 1) not null default 2650 check (calories_goal > 0),
  protein_goal numeric(10, 1) not null default 195 check (protein_goal >= 0),
  carbs_goal numeric(10, 1) not null default 240 check (carbs_goal >= 0),
  fat_goal numeric(10, 1) not null default 75 check (fat_goal >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_daily_goals_updated_at on public.daily_goals;
create trigger trg_daily_goals_updated_at
before update on public.daily_goals
for each row execute function public.set_updated_at();

-- إدراج القيم الافتراضية
insert into public.daily_goals (id, calories_goal, protein_goal, carbs_goal, fat_goal)
values ('default', 2650, 195, 240, 75)
on conflict (id) do nothing;

-- 2. جدول الوجبات المحفوظة / المفضلة (saved_meals)
create table if not exists public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  meal_type text not null default 'غداء' check (meal_type in ('فطور', 'غداء', 'عشاء', 'سناك')),
  added_fat_grams numeric(10, 2) not null default 0 check (added_fat_grams >= 0),
  items jsonb not null default '[]'::jsonb,
  total_calories numeric(10, 2) not null default 0 check (total_calories >= 0),
  total_protein numeric(10, 2) not null default 0 check (total_protein >= 0),
  total_carbs numeric(10, 2) not null default 0 check (total_carbs >= 0),
  total_fat numeric(10, 2) not null default 0 check (total_fat >= 0),
  use_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_saved_meals_updated_at on public.saved_meals;
create trigger trg_saved_meals_updated_at
before update on public.saved_meals
for each row execute function public.set_updated_at();

-- 3. جدول الوجبات المسجلة يومياً (meals)
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  log_date date not null default current_date,
  name text not null,
  meal_type text not null default 'غداء' check (meal_type in ('فطور', 'غداء', 'عشاء', 'سناك')),
  added_fat_grams numeric(10, 2) not null default 0 check (added_fat_grams >= 0),
  total_calories numeric(10, 2) not null default 0 check (total_calories >= 0),
  total_protein numeric(10, 2) not null default 0 check (total_protein >= 0),
  total_carbs numeric(10, 2) not null default 0 check (total_carbs >= 0),
  total_fat numeric(10, 2) not null default 0 check (total_fat >= 0),
  overall_confidence text check (overall_confidence in ('عالية', 'متوسطة', 'منخفضة') or overall_confidence is null),
  source text not null default 'manual' check (source in ('ai', 'saved', 'manual')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_meals_log_date on public.meals (log_date desc, created_at desc);

drop trigger if exists trg_meals_updated_at on public.meals;
create trigger trg_meals_updated_at
before update on public.meals
for each row execute function public.set_updated_at();

-- 4. جدول مكونات كل وجبة (meal_items)
create table if not exists public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals(id) on delete cascade,
  sort_order integer not null default 0,
  name text not null,
  grams numeric(10, 2) not null default 0 check (grams >= 0),
  min_grams numeric(10, 2),
  max_grams numeric(10, 2),
  calories_per_100g numeric(10, 2) not null default 0 check (calories_per_100g >= 0),
  protein_per_100g numeric(10, 2) not null default 0 check (protein_per_100g >= 0),
  carbs_per_100g numeric(10, 2) not null default 0 check (carbs_per_100g >= 0),
  fat_per_100g numeric(10, 2) not null default 0 check (fat_per_100g >= 0),
  calories numeric(10, 2) not null default 0 check (calories >= 0),
  protein numeric(10, 2) not null default 0 check (protein >= 0),
  carbs numeric(10, 2) not null default 0 check (carbs >= 0),
  fat numeric(10, 2) not null default 0 check (fat >= 0),
  confidence_note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_meal_items_meal_id on public.meal_items (meal_id, sort_order);

-- ============================================================================
-- سياسات الأمان (RLS) للاستخدام الشخصي
-- التطبيق محمي على مستوى الخادم ببوابة رمز PIN (APP_PIN) وجلسة Cookie مشفرة.
-- جميع الطلبات تمر عبر Next.js API Routes باستخدام مفتاح المشروع.
-- ============================================================================
alter table public.daily_goals enable row level security;
alter table public.saved_meals enable row level security;
alter table public.meals enable row level security;
alter table public.meal_items enable row level security;

drop policy if exists "Allow personal app access on daily_goals" on public.daily_goals;
create policy "Allow personal app access on daily_goals"
  on public.daily_goals for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow personal app access on saved_meals" on public.saved_meals;
create policy "Allow personal app access on saved_meals"
  on public.saved_meals for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow personal app access on meals" on public.meals;
create policy "Allow personal app access on meals"
  on public.meals for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow personal app access on meal_items" on public.meal_items;
create policy "Allow personal app access on meal_items"
  on public.meal_items for all
  to anon, authenticated
  using (true)
  with check (true);
