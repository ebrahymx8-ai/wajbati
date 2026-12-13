export type MealType = 'فطور' | 'غداء' | 'عشاء' | 'سناك';

export type ConfidenceLevel = 'عالية' | 'متوسطة' | 'منخفضة';

export type MealSource = 'ai' | 'saved' | 'manual';

export interface DailyGoals {
  id: string;
  calories_goal: number;
  protein_goal: number;
  carbs_goal: number;
  fat_goal: number;
  updated_at?: string;
}

export interface MealItemDraft {
  id: string;
  name: string;
  grams: number;
  min_grams: number | null;
  max_grams: number | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  confidence_note: string | null;
}

export interface MealItemCalculated extends MealItemDraft {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealRecord {
  id: string;
  log_date: string;
  name: string;
  meal_type: MealType;
  added_fat_grams: number;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  overall_confidence: ConfidenceLevel | null;
  source: MealSource;
  notes: string | null;
  created_at: string;
  updated_at: string;
  meal_items: MealItemCalculated[];
}

export interface SavedMealRecord {
  id: string;
  name: string;
  meal_type: MealType;
  added_fat_grams: number;
  items: MealItemDraft[];
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  use_count: number;
  created_at: string;
  updated_at: string;
}

export interface AnalyzeMealItemResponse {
  name: string;
  min_grams: number;
  max_grams: number;
  estimated_grams: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  confidence_note: string;
}

export interface AnalyzeMealResponse {
  meal_title: string;
  overall_confidence: ConfidenceLevel;
  items: AnalyzeMealItemResponse[];
}

export interface MealDraft {
  id?: string;
  log_date: string;
  name: string;
  meal_type: MealType;
  added_fat_grams: number;
  overall_confidence: ConfidenceLevel | null;
  source: MealSource;
  notes: string;
  items: MealItemDraft[];
}
