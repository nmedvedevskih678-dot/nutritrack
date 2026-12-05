export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active'
export type GoalType = 'lose' | 'maintain' | 'gain'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodSource = 'starter' | 'off' | 'custom' | 'recipe'
export type Theme = 'dark' | 'light'
export type Unit = 'g' | 'ml' | 'piece'
export type WaterGoalMode = 'fixed' | 'weight'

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
  targetWeightKg: number | null
  goalRateKgPerWeek: number | null
  goalDate: string | null
  waterGoalMl: number
  waterGoalMode: WaterGoalMode
  firstDayOfWeek: 0 | 1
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
  servingLabel?: string
  gramsPerUnit?: number
  unit?: Unit
  recipeId?: string
  recipeIngredients?: string
  recipeYieldGrams?: number
  recipeServings?: number
  isCustom: boolean
  aliases?: string[]
  cachedAt: string
}

export interface RecipeIngredient {
  foodId?: string
  foodName: string
  grams: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  unit?: Unit
}

export interface Recipe {
  id: string
  name: string
  notes?: string
  servings: number
  rawWeightG: number
  cookedWeightG: number | null
  ingredients: RecipeIngredient[]
  createdAt: string
  updatedAt: string
  isFavorite?: boolean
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
  recipeId?: string
  quantity?: number
  unit?: Unit
  unitLabel?: string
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
  recipeId?: string
  quantity?: number
  unit?: Unit
  unitLabel?: string
  done: boolean
  createdAt: string
}

export interface WeightEntry {
  id: string
  date: string
  weightKg: number
  createdAt: string
}

export interface WaterEntry {
  id: string
  date: string
  ml: number
  createdAt: string
}

export interface FoodPref {
  id: string
  favorite: boolean
  lastUsedAt: string
  useCount: number
}

export interface PlanTemplateItem {
  meal: Meal
  time?: string
  foodId?: string
  foodName: string
  grams: number
  kcal100: number
  protein100: number
  fat100: number
  carbs100: number
  recipeId?: string
  quantity?: number
  unit?: Unit
  unitLabel?: string
}

export interface PlanTemplate {
  id: string
  name: string
  items: PlanTemplateItem[]
  createdAt: string
  updatedAt: string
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

export interface BackupData {
  version: 2
  exportedAt: string
  profile: Profile | null
  foods: Food[]
  entries: Entry[]
  plans: PlanEntry[]
  weights: WeightEntry[]
  recipes: Recipe[]
  water: WaterEntry[]
  templates: PlanTemplate[]
  foodPrefs: FoodPref[]
  theme: Theme
}

export interface BackupDataV1 {
  version: 1
  exportedAt: string
  profile: Profile | null
  foods: Food[]
  entries: Entry[]
  plans: PlanEntry[]
  weights: WeightEntry[]
  theme: Theme
}

export type BackupMode = 'replace' | 'merge'
