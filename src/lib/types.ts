export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active'
export type GoalType = 'lose' | 'maintain' | 'gain'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodSource = 'starter' | 'off' | 'custom'
export type Theme = 'dark' | 'light'

export interface Profile {
  id: string
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: ActivityLevel
  goal: GoalType
  manualCalories: number | null
  proteinPerKg: number
  fatPercent: number
  createdAt: string
  updatedAt: string
}

export interface Food {
  id: string
  name: string
  brand?: string
  barcode?: string
  source: FoodSource
  sourceId?: string
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  servingGrams?: number
  isCustom: boolean
  aliases?: string[]
  cachedAt: string
}

export interface Entry {
  id: string
  date: string
  meal: Meal
  time?: string
  foodId?: string
  foodName: string
  grams: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  kcal: number
  protein: number
  fat: number
  carbs: number
  createdAt: string
}

export interface PlanEntry {
  id: string
  date: string
  meal: Meal
  time?: string
  foodId?: string
  foodName: string
  grams: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  kcal: number
  protein: number
  fat: number
  carbs: number
  done: boolean
  createdAt: string
}

export interface WeightEntry {
  id: string
  date: string
  weightKg: number
  createdAt: string
}

export interface Targets {
  calories: number
  protein: number
  fat: number
  carbs: number
  bmr: number
  tdee: number
}

export interface Totals {
  kcal: number
  protein: number
  fat: number
  carbs: number
}

export interface MetaRow {
  key: string
  value: string
}
