import type { BackupData } from './db'

type Row = Record<string, unknown>

function object(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fields(value: unknown, strings: string[], numbers: string[] = []): value is Row {
  return object(value) &&
    strings.every((key) => typeof value[key] === 'string' && (value[key] as string).length > 0) &&
    numbers.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]))
}

function optionalNumbers(row: Row, keys: string[]): boolean {
  return keys.every((key) => row[key] == null || (typeof row[key] === 'number' && Number.isFinite(row[key])))
}

function optionalStrings(row: Row, keys: string[]): boolean {
  return keys.every((key) => row[key] == null || typeof row[key] === 'string')
}

const macros = ['kcal100', 'protein100', 'fat100', 'carbs100']
const totals = ['grams', 'kcal', 'protein', 'fat', 'carbs']
const meals = ['breakfast', 'lunch', 'dinner', 'snack']
const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const nutrient = (row: Row) => optionalNumbers(row, ['fiber100', 'sugar100', 'sodium100', 'pieceGrams'])
const ingredient = (value: unknown) => fields(value, ['id', 'foodName'], ['grams', ...macros]) && nutrient(value)
const entry = (value: unknown) => fields(value, ['id', 'foodName', 'createdAt'], [...macros, ...totals]) &&
  date(value.date) && meals.includes(String(value.meal)) && nutrient(value) &&
  optionalStrings(value, ['foodId', 'recipeId', 'diaryEntryId', 'time', 'note', 'unit']) &&
  optionalNumbers(value, ['fiber', 'sugar', 'sodium'])
const food = (value: unknown) => fields(value, ['id', 'name', 'cachedAt'], macros) &&
  ['starter', 'off', 'custom', 'pack'].includes(String(value.source)) &&
  typeof value.isCustom === 'boolean' && nutrient(value) &&
  optionalStrings(value, ['brand', 'barcode', 'category', 'unit', 'sourceId', 'lastUsedAt', 'servingLabel']) &&
  optionalNumbers(value, ['servingGrams', 'usageCount']) &&
  (value.aliases == null || (Array.isArray(value.aliases) && value.aliases.every((item) => typeof item === 'string')))
const recipe = (value: unknown) => fields(value, ['id', 'name', 'createdAt', 'updatedAt'], ['cookedGrams', 'servingGrams']) &&
  value.cookedGrams as number > 0 && Array.isArray(value.ingredients) && value.ingredients.every(ingredient) &&
  (value.steps == null || (Array.isArray(value.steps) && value.steps.every((step) => typeof step === 'string')))

export function isBackupData(value: unknown): value is BackupData {
  if (!object(value) || value.version !== 2 || !fields(value, ['exportedAt'])) return false
  const profile = value.profile
  if (profile !== null && !(fields(profile, ['id', 'createdAt', 'updatedAt'], ['age', 'heightCm', 'weightKg', 'proteinPerKg', 'fatPercent']) &&
    ['male', 'female'].includes(String(profile.sex)) &&
    ['sedentary', 'light', 'moderate', 'active', 'very-active'].includes(String(profile.activity)) &&
    ['lose', 'maintain', 'gain'].includes(String(profile.goal)) &&
    optionalNumbers(profile, ['manualCalories', 'targetWeightKg', 'waterGoalMl']))) return false
  const arrays: [string, (item: unknown) => boolean][] = [
    ['foods', food],
    ['entries', entry],
    ['plans', (item) => entry(item) && typeof (item as Row).done === 'boolean'],
    ['weights', (item) => fields(item, ['id', 'createdAt'], ['weightKg']) && date(item.date)],
    ['recipes', recipe],
    ['water', (item) => fields(item, ['id', 'createdAt'], ['ml']) && date(item.date)],
    ['dayLogs', (item) => fields(item, ['updatedAt']) && date(item.date) && (item.note == null || typeof item.note === 'string')],
  ]
  if (arrays.some(([key, check]) => !Array.isArray(value[key]) || !(value[key] as unknown[]).every(check))) return false
  if (value.reminders !== undefined && !(object(value.reminders) && typeof value.reminders.enabled === 'boolean' &&
    typeof value.reminders.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.reminders.time))) return false
  if (value.shopping !== undefined && (!Array.isArray(value.shopping) || !value.shopping.every((item: unknown) =>
    fields(item, ['id', 'name', 'createdAt'], ['quantity']) &&
    ['g', 'ml', 'piece'].includes(String(item.unit)) && typeof item.checked === 'boolean'))) return false
  return Array.isArray(value.installedPacks) && value.installedPacks.every((item) => typeof item === 'string') &&
    (value.theme === 'light' || value.theme === 'dark')
}
