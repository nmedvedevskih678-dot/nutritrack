export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active'
export type GoalType = 'lose' | 'maintain' | 'gain'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodSource = 'starter' | 'off' | 'custom' | 'pack'
export type StoreId = 'perekrestok' | 'vkusno' | 'lavka' | 'samokat' | 'dixy'
export type FoodUnit = 'g' | 'ml' | 'piece'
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
  targetWeightKg?: number | null
  targetDate?: string | null
  waterGoalMl?: number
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
  fiber100?: number
  sugar100?: number
  sodium100?: number
  servingGrams?: number
  servingLabel?: string
  unit?: FoodUnit
  pieceGrams?: number
  isCustom: boolean
  aliases?: string[]
  cachedAt: string
  stores?: StoreId[]
  category?: string
  sourceUrl?: string
  verifiedAt?: string
  packId?: StoreId
  packIds?: StoreId[]
  packVersion?: number
  isFavorite?: boolean
  lastUsedAt?: string
  usageCount?: number
  recipeId?: string
}

export interface Entry {
  id: string
  date: string
  meal: Meal
  time?: string
  foodId?: string
  recipeId?: string
  foodName: string
  grams: number
  unit?: FoodUnit
  pieceGrams?: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  fiber100?: number
  sugar100?: number
  sodium100?: number
  kcal: number
  protein: number
  fat: number
  carbs: number
  fiber?: number
  sugar?: number
  sodium?: number
  note?: string
  createdAt: string
}

export interface PlanEntry {
  id: string
  diaryEntryId?: string
  date: string
  meal: Meal
  time?: string
  foodId?: string
  recipeId?: string
  foodName: string
  grams: number
  unit?: FoodUnit
  pieceGrams?: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  fiber100?: number
  sugar100?: number
  sodium100?: number
  kcal: number
  protein: number
  fat: number
  carbs: number
  fiber?: number
  sugar?: number
  sodium?: number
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
  fiber: number
  sugar: number
  sodium: number
}

export interface ReminderSettings {
  enabled: boolean
  time: string
}

export interface MetaRow {
  key: string
  value: string
}

export interface RecipeIngredient {
  id: string
  foodId?: string
  foodName: string
  grams: number
  unit?: FoodUnit
  pieceGrams?: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  fiber100?: number
  sugar100?: number
  sodium100?: number
}

export interface Recipe {
  id: string
  name: string
  description?: string
  cookedGrams: number
  servingGrams: number
  ingredients: RecipeIngredient[]
  steps?: string[]
  isStarter?: boolean
  createdAt: string
  updatedAt: string
}

export interface ShoppingItem {
  id: string
  name: string
  quantity: number
  unit: FoodUnit
  checked: boolean
  source?: string
  createdAt: string
}

export interface WaterEntry {
  id: string
  date: string
  ml: number
  createdAt: string
}

export interface DayLog {
  date: string
  note?: string
  updatedAt: string
}
