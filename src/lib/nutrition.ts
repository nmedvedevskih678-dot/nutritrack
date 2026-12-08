import type { ActivityLevel, Entry, Food, GoalType, Meal, Profile, Targets, Totals } from './types'
import { round } from './format'

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Минимальная активность',
  light: 'Лёгкая активность',
  moderate: 'Средняя активность',
  active: 'Высокая активность',
  'very-active': 'Очень высокая',
}

export const ACTIVITY_HINTS: Record<ActivityLevel, string> = {
  sedentary: 'Сидячая работа, почти без тренировок',
  light: '1–3 тренировки в неделю',
  moderate: '3–5 тренировок в неделю',
  active: '6–7 тренировок в неделю',
  'very-active': 'Физическая работа или 2 тренировки в день',
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  'very-active': 1.9,
}

export const GOAL_LABELS: Record<GoalType, string> = {
  lose: 'Похудение',
  maintain: 'Поддержание',
  gain: 'Набор массы',
}

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
}

export const MEAL_ORDER: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const MEAL_ICONS: Record<Meal, string> = {
  breakfast: 'sunrise',
  lunch: 'sun',
  dinner: 'moon',
  snack: 'apple',
}

export function calculateBmr(profile: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age
  return Math.max(0, base + (profile.sex === 'male' ? 5 : -161))
}

export function calculateTdee(profile: Profile): number {
  return calculateBmr(profile) * ACTIVITY_MULTIPLIERS[profile.activity]
}

export function calculateTargets(profile: Profile): Targets {
  const bmr = calculateBmr(profile)
  const tdee = calculateTdee(profile)
  const raw = profile.manualCalories && profile.manualCalories > 0
    ? profile.manualCalories
    : profile.goal === 'lose'
      ? tdee * 0.85
      : profile.goal === 'gain'
        ? tdee * 1.1
        : tdee
  const floor = profile.sex === 'male' ? 1500 : 1200
  const calories = Math.max(floor, Math.round(raw / 10) * 10)
  const protein = Math.max(0, Math.round(profile.weightKg * profile.proteinPerKg))
  const fat = Math.max(0, Math.round((calories * profile.fatPercent) / 9))
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))
  return { calories, protein, fat, carbs, bmr: Math.round(bmr), tdee: Math.round(tdee) }
}

export function nutritionForGrams(
  food: Pick<Food, 'kcal100' | 'protein100' | 'fat100' | 'carbs100'> &
    Partial<Pick<Food, 'fiber100' | 'sugar100' | 'sodium100'>>,
  grams: number,
) {
  const factor = Math.max(0, grams) / 100
  return {
    kcal: round(food.kcal100 * factor, 1),
    protein: round(food.protein100 * factor, 1),
    fat: round(food.fat100 * factor, 1),
    carbs: round(food.carbs100 * factor, 1),
    fiber: round((food.fiber100 ?? 0) * factor, 1),
    sugar: round((food.sugar100 ?? 0) * factor, 1),
    sodium: round((food.sodium100 ?? 0) * factor, 1),
  }
}

export function totalsFor(
  entries: (Pick<Entry, 'kcal' | 'protein' | 'fat' | 'carbs'> &
    Partial<Pick<Entry, 'fiber' | 'sugar' | 'sodium'>>)[],
): Totals {
  return entries.reduce<Totals>(
    (totals, entry) => ({
      kcal: round(totals.kcal + entry.kcal, 1),
      protein: round(totals.protein + entry.protein, 1),
      fat: round(totals.fat + entry.fat, 1),
      carbs: round(totals.carbs + entry.carbs, 1),
      fiber: round(totals.fiber + (entry.fiber ?? 0), 1),
      sugar: round(totals.sugar + (entry.sugar ?? 0), 1),
      sodium: round(totals.sodium + (entry.sodium ?? 0), 1),
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, sugar: 0, sodium: 0 },
  )
}

export function remainingCalories(targets: Targets, totals: Totals): number {
  return Math.round(targets.calories - totals.kcal)
}

export function profileComplete(profile: Profile | undefined): profile is Profile {
  return Boolean(
    profile &&
    profile.age > 0 &&
    profile.heightCm > 0 &&
    profile.weightKg > 0,
  )
}
