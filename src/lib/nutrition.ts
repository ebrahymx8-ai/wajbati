import type {
  DailyGoals,
  MealItemCalculated,
  MealItemDraft,
  MealType,
} from '@/types/nutrition';

export const DEFAULT_GOALS: DailyGoals = {
  id: 'default',
  calories_goal: 2650,
  protein_goal: 195,
  carbs_goal: 240,
  fat_goal: 75,
};

export const MEAL_TYPES: MealType[] = ['فطور', 'غداء', 'عشاء', 'سناك'];

export const MACRO_COLORS = {
  calories: '#10B981',
  protein: '#3B82F6',
  carbs: '#F59E0B',
  fat: '#F43F5E',
} as const;

export function round1(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

export function sanitizeNonNegative(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

export function calculateItemMacros(item: MealItemDraft): MealItemCalculated {
  const grams = sanitizeNonNegative(item.grams, 0);
  const factor = grams / 100;
  return {
    ...item,
    grams: round1(grams),
    calories_per_100g: round1(sanitizeNonNegative(item.calories_per_100g, 0)),
    protein_per_100g: round1(sanitizeNonNegative(item.protein_per_100g, 0)),
    carbs_per_100g: round1(sanitizeNonNegative(item.carbs_per_100g, 0)),
    fat_per_100g: round1(sanitizeNonNegative(item.fat_per_100g, 0)),
    calories: round1(sanitizeNonNegative(item.calories_per_100g, 0) * factor),
    protein: round1(sanitizeNonNegative(item.protein_per_100g, 0) * factor),
    carbs: round1(sanitizeNonNegative(item.carbs_per_100g, 0) * factor),
    fat: round1(sanitizeNonNegative(item.fat_per_100g, 0) * factor),
  };
}

export function calculateMealTotals(
  items: MealItemDraft[],
  addedFatGrams: number
): {
  calculatedItems: MealItemCalculated[];
  addedFatGrams: number;
  addedFatCalories: number;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
} {
  const cleanAddedFat = round1(sanitizeNonNegative(addedFatGrams, 0));
  const addedFatCalories = round1(cleanAddedFat * 9);
  const calculatedItems = items.map(calculateItemMacros);

  let calories = addedFatCalories;
  let protein = 0;
  let carbs = 0;
  let fat = cleanAddedFat;

  for (const item of calculatedItems) {
    calories += item.calories;
    protein += item.protein;
    carbs += item.carbs;
    fat += item.fat;
  }

  return {
    calculatedItems,
    addedFatGrams: cleanAddedFat,
    addedFatCalories,
    total_calories: round1(calories),
    total_protein: round1(protein),
    total_carbs: round1(carbs),
    total_fat: round1(fat),
  };
}

export function createClientItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatArabicDate(dateStr: string): string {
  const today = getTodayDateString();
  if (dateStr === today) return 'اليوم';
  if (dateStr === shiftDateString(today, -1)) return 'أمس';
  if (dateStr === shiftDateString(today, 1)) return 'غداً';

  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('ar-SA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatNumber(value: number, decimals = 0): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimals,
  }).format(rounded);
}
