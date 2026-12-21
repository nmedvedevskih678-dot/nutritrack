import Dexie, { type Table, type Transaction } from 'dexie'
import type {
  DayLog,
  Entry,
  Food,
  MetaRow,
  PlanEntry,
  Profile,
  Recipe,
  ReminderSettings,
  ShoppingItem,
  StoreId,
  Theme,
  WaterEntry,
  WeightEntry,
} from './types'
import { isBackupData } from './backupValidation'
import { STARTER_VERSION } from '../data/catalogVersion'

const PACK_VERSION = '12'
const VALID_STORES = new Set<StoreId>(['perekrestok', 'vkusno', 'lavka', 'samokat', 'dixy'])

class NutriTrackDatabase extends Dexie {
  foods!: Table<Food, string>
  entries!: Table<Entry, string>
  plans!: Table<PlanEntry, string>
  weights!: Table<WeightEntry, string>
  profile!: Table<Profile, string>
  meta!: Table<MetaRow, string>
  recipes!: Table<Recipe, string>
  water!: Table<WaterEntry, string>
  dayLogs!: Table<DayLog, string>
  shopping!: Table<ShoppingItem, string>

  constructor() {
    super('nutritrack')
    this.version(1).stores({
      foods: 'id, name, barcode, source, cachedAt',
      entries: 'id, date, meal, foodId, createdAt',
      plans: 'id, date, meal, createdAt',
      weights: 'id, date',
      profile: 'id',
      meta: 'key',
    })
    this.version(2).stores({
      foods: 'id, name, barcode, source, cachedAt, packId, isFavorite, lastUsedAt',
      entries: 'id, date, meal, foodId, recipeId, createdAt',
      plans: 'id, date, meal, createdAt',
      weights: 'id, date',
      profile: 'id',
      meta: 'key',
      recipes: 'id, name, createdAt',
      water: 'id, date, createdAt',
      dayLogs: 'date',
    })
    this.version(3).stores({
      foods: 'id, name, barcode, source, cachedAt, packId, isFavorite, lastUsedAt',
      entries: 'id, date, meal, foodId, recipeId, createdAt',
      plans: 'id, date, meal, createdAt',
      weights: 'id, date',
      profile: 'id',
      meta: 'key',
      recipes: 'id, name, createdAt',
      water: 'id, date, createdAt',
      dayLogs: 'date',
      shopping: 'id, name, checked, createdAt',
    })
  }
}

export const db = new NutriTrackDatabase()

let catalog: Food[] | undefined
let catalogRevision = 0
function invalidateCatalog() {
  catalog = undefined
  catalogRevision++
}
const watchedTransactions = new WeakSet<Transaction>()
function watchCatalog(transaction: Transaction) {
  if (watchedTransactions.has(transaction)) return
  watchedTransactions.add(transaction)
  transaction.on('complete', invalidateCatalog)
}
db.foods.hook('creating', (_key, _value, transaction) => { watchCatalog(transaction) })
db.foods.hook('updating', (_changes, _key, _value, transaction) => { watchCatalog(transaction) })
db.foods.hook('deleting', (_key, _value, transaction) => { watchCatalog(transaction) })
// Dexie also emits this event for writes from other tabs.
Dexie.on('storagemutated', invalidateCatalog)

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function isStoreId(value: string): value is StoreId {
  return VALID_STORES.has(value as StoreId)
}

export async function getInstalledPacks(): Promise<StoreId[]> {
  const row = await db.meta.get('installedPacks')
  if (!row?.value) return []
  try {
    const parsed = JSON.parse(row.value) as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((item): item is StoreId => typeof item === 'string' && isStoreId(item)))]
  } catch {
    return []
  }
}

function packFoodKey(food: Pick<Food, 'name' | 'brand'>): string {
  return `${normalize(food.name)}|${normalize(food.brand ?? '')}`
}

async function syncPackFoods(installed: StoreId[]): Promise<void> {
  const { ALL_PACK_FOODS } = await import('../data/storePacks')
  const existing = await db.foods.where('source').equals('pack').toArray()
  const saved = new Map<string, Pick<Food, 'isFavorite' | 'lastUsedAt' | 'usageCount'>>()
  for (const food of existing) {
    const key = packFoodKey(food)
    const previous = saved.get(key)
    saved.set(key, {
      isFavorite: Boolean(previous?.isFavorite || food.isFavorite),
      lastUsedAt:
        previous?.lastUsedAt && previous.lastUsedAt > (food.lastUsedAt ?? '')
          ? previous.lastUsedAt
          : food.lastUsedAt,
      usageCount: Math.max(previous?.usageCount ?? 0, food.usageCount ?? 0),
    })
  }

  await db.foods.where('source').equals('pack').delete()

  const nextFoods = ALL_PACK_FOODS
    .filter((food) => food.packIds?.some((store) => installed.includes(store)))
    .map((food) => {
      const selected = (food.packIds ?? []).filter((store) => installed.includes(store))
      const stores = (food.stores ?? selected).filter((store) => installed.includes(store))
      const previous = saved.get(packFoodKey(food))
      return {
        ...food,
        stores,
        packId: selected[0],
        isFavorite: previous?.isFavorite ?? food.isFavorite,
        lastUsedAt: previous?.lastUsedAt ?? food.lastUsedAt,
        usageCount: Math.max(previous?.usageCount ?? 0, food.usageCount ?? 0),
      }
    })

  if (nextFoods.length) await db.foods.bulkPut(nextFoods)
}

export async function setInstalledPacks(stores: StoreId[]): Promise<void> {
  const next = [...new Set(stores.filter(isStoreId))]
  await syncPackFoods(next)
  for (const store of next) {
    await db.meta.put({ key: `pack:${store}`, value: PACK_VERSION })
  }
  await db.meta.put({ key: 'packFoodsVersion', value: PACK_VERSION })
  await db.meta.put({ key: 'installedPacks', value: JSON.stringify(next) })
}

export async function getStoreSetupDone(): Promise<boolean> {
  const row = await db.meta.get('storeSetupDone')
  return row?.value === '1'
}

export async function markStoreSetupDone(): Promise<void> {
  await db.meta.put({ key: 'storeSetupDone', value: '1' })
}

export async function ensurePacks(): Promise<void> {
  const installed = await getInstalledPacks()
  const version = await db.meta.get('packFoodsVersion')
  if (!installed.length) return
  if (version?.value === PACK_VERSION) return
  await syncPackFoods(installed)
  for (const store of installed) {
    await db.meta.put({ key: `pack:${store}`, value: PACK_VERSION })
  }
  await db.meta.put({ key: 'packFoodsVersion', value: PACK_VERSION })
}

export async function ensureSeeded(): Promise<void> {
  const row = await db.meta.get('starterVersion')
  if (row?.value !== String(STARTER_VERSION)) {
    const { STARTER_FOODS } = await import('../data/starterFoods')
    await db.foods.bulkPut(STARTER_FOODS)
    await db.meta.put({ key: 'starterVersion', value: String(STARTER_VERSION) })
  }
  await ensurePacks()
}

export async function getTheme(): Promise<Theme> {
  const row = await db.meta.get('theme')
  return row?.value === 'light' ? 'light' : 'dark'
}

export async function saveTheme(theme: Theme): Promise<void> {
  await db.meta.put({ key: 'theme', value: theme })
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  const row = await db.meta.get('reminders')
  if (!row?.value) return { enabled: false, time: '20:00' }
  try {
    const parsed = JSON.parse(row.value) as Partial<ReminderSettings>
    return {
      enabled: Boolean(parsed.enabled),
      time: /^\d{2}:\d{2}$/.test(parsed.time ?? '') ? parsed.time! : '20:00',
    }
  } catch {
    return { enabled: false, time: '20:00' }
  }
}

export async function saveReminderSettings(settings: ReminderSettings): Promise<void> {
  await db.meta.put({ key: 'reminders', value: JSON.stringify(settings) })
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profile.put({
    ...defaultProfile(),
    ...profile,
    id: 'me',
    targetWeightKg: profile.targetWeightKg ?? null,
    targetDate: profile.targetDate ?? null,
    waterGoalMl: profile.waterGoalMl ?? 2000,
  })
}

export function defaultProfile(): Profile {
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
    targetDate: null,
    waterGoalMl: 2000,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

function normalize(value: string): string {
  return value
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export async function searchLocalFoods(query: string, limit = 40): Promise<Food[]> {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const revision = catalogRevision
  const foods = catalog ?? await db.foods.toArray()
  if (revision === catalogRevision) catalog = foods
  const scored = foods
    .map((food) => {
      const haystack = normalize(
        [food.name, food.brand, food.category, ...(food.aliases ?? [])].filter(Boolean).join(' '),
      )
      if (!words.every((word) => haystack.includes(word))) return null
      let score = 0
      if (normalize(food.name).startsWith(words.join(' '))) score += 3
      if (food.isFavorite) score += 2
      if (food.isCustom) score += 1
      if (food.source === 'pack') score += 1.5
      if (food.source === 'off') score += 0.5
      return { food, score }
    })
    .filter((item): item is { food: Food; score: number } => item !== null)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'ru'))
    .slice(0, limit)
  return scored.map((item) => item.food)
}

export async function getFoodByBarcode(barcode: string): Promise<Food | undefined> {
  return db.foods.where('barcode').equals(barcode).first()
}

export async function cacheFoods(foods: Food[]): Promise<void> {
  if (!foods.length) return
  const existing = await db.foods.bulkGet(foods.map((food) => food.id))
  const merged = foods.map((food, index) => {
    const current = existing[index]
    return current
      ? {
          ...food,
          isFavorite: current.isFavorite,
          lastUsedAt: current.lastUsedAt,
          usageCount: current.usageCount,
        }
      : food
  })
  await db.foods.bulkPut(merged)
}

export async function addCustomFood(food: Food): Promise<void> {
  await db.foods.put(food)
}

export async function deleteCustomFood(id: string): Promise<void> {
  const existing = await db.foods.get(id)
  if (existing?.isCustom) {
    await db.foods.delete(id)
  }
}

export async function toggleFoodFavorite(id: string, isFavorite: boolean): Promise<void> {
  await db.foods.update(id, { isFavorite })
}

export async function recordFoodUsage(id: string): Promise<void> {
  const food = await db.foods.get(id)
  if (!food || food.id.startsWith('quick-') || food.id.startsWith('recipe-')) return
  await db.foods.update(id, {
    usageCount: (food.usageCount ?? 0) + 1,
    lastUsedAt: new Date().toISOString(),
  })
}

export async function saveRecipe(recipe: Recipe): Promise<void> {
  await db.recipes.put(recipe)
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.recipes.delete(id)
}

export async function saveDayLog(date: string, note: string): Promise<void> {
  await db.dayLogs.put({ date, note, updatedAt: new Date().toISOString() })
}

export async function addWater(date: string, ml: number): Promise<void> {
  if (!Number.isFinite(ml) || ml <= 0) return
  await db.water.add({ id: createId(), date, ml: Math.round(ml), createdAt: new Date().toISOString() })
}

export async function deleteWater(id: string): Promise<void> {
  await db.water.delete(id)
}

export async function transferPlan(id: string): Promise<boolean> {
  return db.transaction('rw', db.plans, db.entries, async () => {
    const plan = await db.plans.get(id)
    if (!plan) return false
    if (plan.diaryEntryId && await db.entries.get(plan.diaryEntryId)) return false
    const { done: _done, diaryEntryId: _previous, ...snapshot } = plan
    const entryId = createId()
    await db.entries.add({ ...snapshot, id: entryId, createdAt: new Date().toISOString() })
    await db.plans.update(id, { done: true, diaryEntryId: entryId })
    return true
  })
}

export async function removeDiaryEntry(id: string): Promise<void> {
  await db.transaction('rw', db.plans, db.entries, async () => {
    await db.entries.delete(id)
    await db.plans.filter((plan) => plan.diaryEntryId === id).modify({ diaryEntryId: undefined, done: false })
  })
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
  dayLogs: DayLog[]
  shopping?: ShoppingItem[]
  reminders?: ReminderSettings
  installedPacks: StoreId[]
  theme: Theme
}

export async function exportBackup(): Promise<BackupData> {
  const [profile, foods, entries, plans, weights, recipes, water, dayLogs, installedPacks, theme, shopping, reminders] = await Promise.all([
    db.profile.get('me'),
    db.foods.toArray(),
    db.entries.toArray(),
    db.plans.toArray(),
    db.weights.toArray(),
    db.recipes.toArray(),
    db.water.toArray(),
    db.dayLogs.toArray(),
    getInstalledPacks(),
    getTheme(),
    db.shopping.toArray(),
    getReminderSettings(),
  ])
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    foods,
    entries,
    plans,
    weights,
    recipes,
    water,
    dayLogs,
    shopping,
    reminders,
    installedPacks,
    theme,
  }
}

export async function importBackup(data: BackupData): Promise<void> {
  if (!isBackupData(data)) throw new Error('Invalid backup')
  await db.transaction(
    'rw',
    [db.foods, db.entries, db.plans, db.weights, db.profile, db.meta, db.recipes, db.water, db.dayLogs, db.shopping],
    async () => {
      await Promise.all([
        db.foods.clear(),
        db.entries.clear(),
        db.plans.clear(),
        db.weights.clear(),
        db.profile.clear(),
        db.recipes.clear(),
        db.water.clear(),
        db.dayLogs.clear(),
        db.shopping.clear(),
        db.meta.clear(),
      ])
      if (data.profile) await saveProfile(data.profile)
      if (Array.isArray(data.foods) && data.foods.length) await db.foods.bulkPut(data.foods)
      if (Array.isArray(data.entries)) await db.entries.bulkPut(data.entries)
      if (Array.isArray(data.plans)) await db.plans.bulkPut(data.plans)
      if (Array.isArray(data.weights)) await db.weights.bulkPut(data.weights)
      if (Array.isArray(data.recipes)) await db.recipes.bulkPut(data.recipes)
      if (Array.isArray(data.water)) await db.water.bulkPut(data.water)
      if (Array.isArray(data.dayLogs)) await db.dayLogs.bulkPut(data.dayLogs)
      if (data.shopping) await db.shopping.bulkPut(data.shopping)
      if (data.reminders) await saveReminderSettings(data.reminders)
      await db.meta.put({ key: 'theme', value: data.theme === 'light' ? 'light' : 'dark' })
      const packs = Array.isArray(data.installedPacks) ? data.installedPacks.filter(isStoreId) : []
      await db.meta.put({ key: 'installedPacks', value: JSON.stringify([...new Set(packs)]) })
      await db.meta.put({ key: 'storeSetupDone', value: '1' })
    },
  )
  await ensureSeeded()
}

export async function resetEverything(): Promise<void> {
  await db.transaction(
    'rw',
    [db.foods, db.entries, db.plans, db.weights, db.profile, db.meta, db.recipes, db.water, db.dayLogs, db.shopping],
    async () => {
      await Promise.all([
        db.foods.clear(),
        db.entries.clear(),
        db.plans.clear(),
        db.weights.clear(),
        db.profile.clear(),
        db.meta.clear(),
        db.recipes.clear(),
        db.water.clear(),
        db.dayLogs.clear(),
        db.shopping.clear(),
      ])
    },
  )
  await ensureSeeded()
}
