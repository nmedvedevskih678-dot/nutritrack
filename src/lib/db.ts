import Dexie, { type Table } from 'dexie'
import type { Entry, Food, MetaRow, PlanEntry, Profile, Theme, WeightEntry } from './types'
import { STARTER_FOODS, STARTER_VERSION } from '../data/starterFoods'

class NutriTrackDatabase extends Dexie {
  foods!: Table<Food, string>
  entries!: Table<Entry, string>
  plans!: Table<PlanEntry, string>
  weights!: Table<WeightEntry, string>
  profile!: Table<Profile, string>
  meta!: Table<MetaRow, string>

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
  }
}

export const db = new NutriTrackDatabase()

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function ensureSeeded(): Promise<void> {
  const row = await db.meta.get('starterVersion')
  if (row?.value === String(STARTER_VERSION)) return
  await db.foods.bulkPut(STARTER_FOODS)
  await db.meta.put({ key: 'starterVersion', value: String(STARTER_VERSION) })
}

export async function getTheme(): Promise<Theme> {
  const row = await db.meta.get('theme')
  return row?.value === 'light' ? 'light' : 'dark'
}

export async function saveTheme(theme: Theme): Promise<void> {
  await db.meta.put({ key: 'theme', value: theme })
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profile.put(profile)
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
  const foods = await db.foods.toArray()
  const scored = foods
    .map((food) => {
      const haystack = normalize([food.name, food.brand, ...(food.aliases ?? [])].filter(Boolean).join(' '))
      if (!words.every((word) => haystack.includes(word))) return null
      let score = 0
      if (normalize(food.name).startsWith(words.join(' '))) score += 3
      if (food.isCustom) score += 1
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
  await db.foods.bulkPut(foods)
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

export interface BackupData {
  version: 1
  exportedAt: string
  profile: Profile | null
  foods: Food[]
  entries: Entry[]
  plans: PlanEntry[]
  weights: WeightEntry[]
  theme: Theme
}

export async function exportBackup(): Promise<BackupData> {
  const [profile, foods, entries, plans, weights, theme] = await Promise.all([
    db.profile.get('me'),
    db.foods.toArray(),
    db.entries.toArray(),
    db.plans.toArray(),
    db.weights.toArray(),
    getTheme(),
  ])
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    foods,
    entries,
    plans,
    weights,
    theme,
  }
}

export async function importBackup(data: BackupData): Promise<void> {
  await db.transaction('rw', [db.foods, db.entries, db.plans, db.weights, db.profile, db.meta], async () => {
    await Promise.all([
      db.foods.clear(),
      db.entries.clear(),
      db.plans.clear(),
      db.weights.clear(),
      db.profile.clear(),
    ])
    if (data.profile) await db.profile.put(data.profile)
    if (Array.isArray(data.foods) && data.foods.length) await db.foods.bulkPut(data.foods)
    if (Array.isArray(data.entries)) await db.entries.bulkPut(data.entries)
    if (Array.isArray(data.plans)) await db.plans.bulkPut(data.plans)
    if (Array.isArray(data.weights)) await db.weights.bulkPut(data.weights)
    await db.meta.put({ key: 'theme', value: data.theme === 'light' ? 'light' : 'dark' })
  })
  await ensureSeeded()
}

export async function resetEverything(): Promise<void> {
  await db.transaction('rw', [db.foods, db.entries, db.plans, db.weights, db.profile, db.meta], async () => {
    await Promise.all([
      db.foods.clear(),
      db.entries.clear(),
      db.plans.clear(),
      db.weights.clear(),
      db.profile.clear(),
      db.meta.clear(),
    ])
  })
  await ensureSeeded()
}
