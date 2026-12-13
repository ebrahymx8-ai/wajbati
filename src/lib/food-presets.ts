export interface FoodPreset {
  name: string;
  default_grams: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
}

export const COMMON_FOOD_PRESETS: FoodPreset[] = [
  {
    name: 'صدر دجاج مشوي',
    default_grams: 150,
    calories_per_100g: 165,
    protein_per_100g: 31,
    carbs_per_100g: 0,
    fat_per_100g: 3.6,
  },
  {
    name: 'أرز أبيض مطبوخ',
    default_grams: 180,
    calories_per_100g: 130,
    protein_per_100g: 2.7,
    carbs_per_100g: 28.2,
    fat_per_100g: 0.3,
  },
  {
    name: 'لحم بقري مشوي قليل الدهن',
    default_grams: 150,
    calories_per_100g: 215,
    protein_per_100g: 26,
    carbs_per_100g: 0,
    fat_per_100g: 12,
  },
  {
    name: 'بيض مسلوق',
    default_grams: 100,
    calories_per_100g: 155,
    protein_per_100g: 13,
    carbs_per_100g: 1.1,
    fat_per_100g: 11,
  },
  {
    name: 'خبز عربي أسمر',
    default_grams: 60,
    calories_per_100g: 250,
    protein_per_100g: 9,
    carbs_per_100g: 50,
    fat_per_100g: 1.5,
  },
  {
    name: 'سمك سلمون مشوي',
    default_grams: 150,
    calories_per_100g: 208,
    protein_per_100g: 20.4,
    carbs_per_100g: 0,
    fat_per_100g: 13.4,
  },
  {
    name: 'شوفان جاف',
    default_grams: 60,
    calories_per_100g: 389,
    protein_per_100g: 16.9,
    carbs_per_100g: 66.3,
    fat_per_100g: 6.9,
  },
  {
    name: 'زبادي يوناني قليل الدسم',
    default_grams: 170,
    calories_per_100g: 73,
    protein_per_100g: 10,
    carbs_per_100g: 3.9,
    fat_per_100g: 1.9,
  },
  {
    name: 'بطاطس مشوية',
    default_grams: 150,
    calories_per_100g: 93,
    protein_per_100g: 2.5,
    carbs_per_100g: 21.2,
    fat_per_100g: 0.1,
  },
  {
    name: 'سلطة خضراء طازجة',
    default_grams: 120,
    calories_per_100g: 22,
    protein_per_100g: 1.3,
    carbs_per_100g: 4,
    fat_per_100g: 0.2,
  },
  {
    name: 'تمر سكري',
    default_grams: 35,
    calories_per_100g: 282,
    protein_per_100g: 2.5,
    carbs_per_100g: 75,
    fat_per_100g: 0.4,
  },
  {
    name: 'زيت زيتون',
    default_grams: 5,
    calories_per_100g: 884,
    protein_per_100g: 0,
    carbs_per_100g: 0,
    fat_per_100g: 100,
  },
];
