import { normalizeProfile } from './profile'
import type {
  BackupData,
  Entry,
  Food,
  FoodPref,
  PlanEntry,
  PlanTemplate,
  Profile,
  Recipe,
  Theme,
  WaterEntry,
  WeightEntry,
} from './types'

type AnyRecord = Record<string, unknown>

const isRecord = (value: unknown): value is AnyRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asNumber = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const asIsoDate = (value: unknown, fallback: string): string => {
  const text = asString(value)
  return text && Number.isFinite(Date.parse(text)) ? text : fallback
}

const asUnit = (value: unknown): 'g' | 'ml' | 'piece' | undefined =>
  value === 'g' || value === 'ml' || value === 'piece' ? value : undefined

const asMeal = (value: unknown): 'breakfast' | 'lunch' | 'dinner' | 'snack' =>
  value === 'lunch' || value === 'dinner' || value === 'snack' ? value : 'breakfast'

const asSource = (value: unknown): Food['source'] =>
  value === 'starter' || value === 'off' || value === 'recipe' ? value : 'custom'

function sanitizeFood(raw: unknown): Food | null {
  if (!isRecord(raw)) return null
  const name = asString(raw.name).trim()
  if (!name) return null
  const id = asString(raw.id).trim()
  if (!id) return null
  return {
    id,
    name,
    brand: asString(raw.brand) || undefined,
    barcode: asString(raw.barcode) || undefined,
    source: asSource(raw.source),
    sourceId: asString(raw.sourceId) || undefined,
    kcal100: Math.max(0, asNumber(raw.kcal100)),
    protein100: Math.max(0, asNumber(raw.protein100)),
    fat100: Math.max(0, asNumber(raw.fat100)),
    carbs100: Math.max(0, asNumber(raw.carbs100)),
    servingGrams: asNumber(raw.servingGrams, 0) > 0 ? asNumber(raw.servingGrams) : undefined,
    servingLabel: asString(raw.servingLabel) || undefined,
    gramsPerUnit: asNumber(raw.gramsPerUnit, 0) > 0 ? asNumber(raw.gramsPerUnit) : undefined,
    unit: asUnit(raw.unit),
    recipeId: asString(raw.recipeId) || undefined,
    recipeIngredients: asString(raw.recipeIngredients) || undefined,
    recipeYieldGrams: asNumber(raw.recipeYieldGrams, 0) > 0 ? asNumber(raw.recipeYieldGrams) : undefined,
    recipeServings: asNumber(raw.recipeServings, 0) > 0 ? asNumber(raw.recipeServings) : undefined,
    isCustom: Boolean(raw.isCustom),
    aliases: Array.isArray(raw.aliases) ? raw.aliases.filter((item): item is string => typeof item === 'string') : undefined,
    cachedAt: asIsoDate(raw.cachedAt, new Date().toISOString()),
  }
}

function sanitizeEntry(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  const date = asString(raw.date).trim()
  const foodName = asString(raw.foodName).trim()
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !foodName) return null
  const grams = Math.max(0, asNumber(raw.grams))
  return {
    id,
    date,
    meal: asMeal(raw.meal),
    time: asString(raw.time) || undefined,
    foodId: asString(raw.foodId) || undefined,
    foodName,
    grams,
    kcal100: Math.max(0, asNumber(raw.kcal100)),
    protein100: Math.max(0, asNumber(raw.protein100)),
    fat100: Math.max(0, asNumber(raw.fat100)),
    carbs100: Math.max(0, asNumber(raw.carbs100)),
    kcal: Math.max(0, asNumber(raw.kcal)),
    protein: Math.max(0, asNumber(raw.protein)),
    fat: Math.max(0, asNumber(raw.fat)),
    carbs: Math.max(0, asNumber(raw.carbs)),
    recipeId: asString(raw.recipeId) || undefined,
    quantity: asNumber(raw.quantity, 0) > 0 ? asNumber(raw.quantity) : undefined,
    unit: asUnit(raw.unit),
    unitLabel: asString(raw.unitLabel) || undefined,
    createdAt: asIsoDate(raw.createdAt, new Date().toISOString()),
  }
}

function sanitizePlan(raw: unknown): PlanEntry | null {
  const entry = sanitizeEntry(raw)
  if (!entry) return null
  return { ...entry, done: Boolean(isRecord(raw) && raw.done) }
}

function sanitizeWeight(raw: unknown): WeightEntry | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  const date = asString(raw.date).trim()
  const weightKg = asNumber(raw.weightKg)
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || weightKg <= 0) return null
  return { id, date, weightKg, createdAt: asIsoDate(raw.createdAt, new Date().toISOString()) }
}

function sanitizeIngredient(raw: unknown): Recipe['ingredients'][number] | null {
  if (!isRecord(raw)) return null
  const foodName = asString(raw.foodName).trim()
  if (!foodName) return null
  return {
    foodId: asString(raw.foodId) || undefined,
    foodName,
    grams: Math.max(0, asNumber(raw.grams)),
    kcal100: Math.max(0, asNumber(raw.kcal100)),
    protein100: Math.max(0, asNumber(raw.protein100)),
    fat100: Math.max(0, asNumber(raw.fat100)),
    carbs100: Math.max(0, asNumber(raw.carbs100)),
    unit: asUnit(raw.unit),
  }
}

function sanitizeRecipe(raw: unknown): Recipe | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  const name = asString(raw.name).trim()
  if (!id || !name) return null
  const ingredients = asArray(raw.ingredients)
    .map(sanitizeIngredient)
    .filter((item): item is Recipe['ingredients'][number] => item !== null)
  const rawWeightG = Math.max(0, asNumber(raw.rawWeightG, ingredients.reduce((sum, item) => sum + item.grams, 0)))
  return {
    id,
    name,
    notes: asString(raw.notes) || undefined,
    servings: Math.max(1, Math.round(asNumber(raw.servings, 1))),
    rawWeightG,
    cookedWeightG: asNumber(raw.cookedWeightG, 0) > 0 ? asNumber(raw.cookedWeightG) : null,
    ingredients,
    createdAt: asIsoDate(raw.createdAt, new Date().toISOString()),
    updatedAt: asIsoDate(raw.updatedAt, new Date().toISOString()),
    isFavorite: Boolean(isRecord(raw) && raw.isFavorite),
  }
}

function sanitizeWater(raw: unknown): WaterEntry | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  const date = asString(raw.date).trim()
  const ml = asNumber(raw.ml)
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || ml <= 0) return null
  return { id, date, ml, createdAt: asIsoDate(raw.createdAt, new Date().toISOString()) }
}

function sanitizeTemplate(raw: unknown): PlanTemplate | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  const name = asString(raw.name).trim()
  if (!id || !name) return null
  const items = asArray(raw.items)
    .map((item): PlanTemplate['items'][number] | null => {
      if (!isRecord(item)) return null
      const foodName = asString(item.foodName).trim()
      if (!foodName) return null
      return {
        meal: asMeal(item.meal),
        time: asString(item.time) || undefined,
        foodId: asString(item.foodId) || undefined,
        foodName,
        grams: Math.max(0, asNumber(item.grams)),
        kcal100: Math.max(0, asNumber(item.kcal100)),
        protein100: Math.max(0, asNumber(item.protein100)),
        fat100: Math.max(0, asNumber(item.fat100)),
        carbs100: Math.max(0, asNumber(item.carbs100)),
        recipeId: asString(item.recipeId) || undefined,
        quantity: asNumber(item.quantity, 0) > 0 ? asNumber(item.quantity) : undefined,
        unit: asUnit(item.unit),
        unitLabel: asString(item.unitLabel) || undefined,
      }
    })
    .filter((item): item is PlanTemplate['items'][number] => item !== null)
  return {
    id,
    name,
    items,
    createdAt: asIsoDate(raw.createdAt, new Date().toISOString()),
    updatedAt: asIsoDate(raw.updatedAt, new Date().toISOString()),
  }
}

function sanitizeFoodPref(raw: unknown): FoodPref | null {
  if (!isRecord(raw)) return null
  const id = asString(raw.id).trim()
  if (!id) return null
  return {
    id,
    favorite: Boolean(raw.favorite),
    lastUsedAt: asIsoDate(raw.lastUsedAt, new Date().toISOString()),
    useCount: Math.max(0, Math.round(asNumber(raw.useCount))),
  }
}

export function parseBackup(raw: unknown): BackupData {
  if (!isRecord(raw)) throw new Error('Файл резервной копии повреждён: это не JSON-объект.')
  const version = asNumber(raw.version, 1)
  if (version !== 1 && version !== 2) {
    throw new Error(`Неподдерживаемая версия резервной копии: ${String(raw.version)}.`)
  }

  const profileRaw = isRecord(raw.profile) ? (raw.profile as Partial<Profile>) : null
  const profile = profileRaw ? normalizeProfile(profileRaw) : null
  const theme: Theme = raw.theme === 'dark' ? 'dark' : 'light'

  const foods = asArray(raw.foods).map(sanitizeFood).filter((item): item is Food => item !== null)
  const entries = asArray(raw.entries).map(sanitizeEntry).filter((item): item is Entry => item !== null)
  const plans = asArray(raw.plans).map(sanitizePlan).filter((item): item is PlanEntry => item !== null)
  const weights = asArray(raw.weights).map(sanitizeWeight).filter((item): item is WeightEntry => item !== null)
  const recipes = asArray(raw.recipes).map(sanitizeRecipe).filter((item): item is Recipe => item !== null)
  const water = asArray(raw.water).map(sanitizeWater).filter((item): item is WaterEntry => item !== null)
  const templates = asArray(raw.templates).map(sanitizeTemplate).filter((item): item is PlanTemplate => item !== null)
  const foodPrefs = asArray(raw.foodPrefs).map(sanitizeFoodPref).filter((item): item is FoodPref => item !== null)

  if (!profile && !foods.length && !entries.length && !plans.length && !weights.length && !recipes.length) {
    throw new Error('В резервной копии нет данных профиля и дневника.')
  }

  return {
    version: 2,
    exportedAt: asIsoDate(raw.exportedAt, new Date().toISOString()),
    profile,
    foods,
    entries,
    plans,
    weights,
    recipes,
    water,
    templates,
    foodPrefs,
    theme,
  }
}
