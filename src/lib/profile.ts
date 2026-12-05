import type { Profile } from './types'

export function defaultProfile(): Profile {
  const now = new Date().toISOString()
  return {
    id: 'me',
    sex: 'male',
    age: 30,
    heightCm: 175,
    weightKg: 75,
    activity: 'moderate',
    goal: 'maintain',
    manualCalories: null,
    proteinPerKg: 1.8,
    fatPercent: 0.27,
    targetWeightKg: null,
    goalRateKgPerWeek: 0.5,
    goalDate: null,
    waterGoalMl: 2000,
    waterGoalMode: 'fixed',
    firstDayOfWeek: 1,
    createdAt: now,
    updatedAt: now,
  }
}

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function normalizeProfile(value: Partial<Profile> | null | undefined): Profile {
  const base = defaultProfile()
  if (!value || typeof value !== 'object') return base
  const firstDay = value.firstDayOfWeek === 0 ? 0 : 1
  return {
    ...base,
    ...value,
    id: value.id || base.id,
    age: finite(value.age, base.age),
    heightCm: finite(value.heightCm, base.heightCm),
    weightKg: finite(value.weightKg, base.weightKg),
    proteinPerKg: finite(value.proteinPerKg, base.proteinPerKg),
    fatPercent: finite(value.fatPercent, base.fatPercent),
    manualCalories: nullableNumber(value.manualCalories),
    targetWeightKg: nullableNumber(value.targetWeightKg),
    goalRateKgPerWeek: nullableNumber(value.goalRateKgPerWeek),
    goalDate: typeof value.goalDate === 'string' && value.goalDate ? value.goalDate : null,
    waterGoalMl: Math.max(0, finite(value.waterGoalMl, base.waterGoalMl)),
    waterGoalMode: value.waterGoalMode === 'weight' ? 'weight' : 'fixed',
    firstDayOfWeek: firstDay,
    createdAt: value.createdAt || base.createdAt,
    updatedAt: value.updatedAt || base.updatedAt,
  }
}
