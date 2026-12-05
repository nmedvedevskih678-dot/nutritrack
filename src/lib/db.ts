import Dexie, { type Table } from 'dexie'
import type {
  BackupData,
  BackupMode,
  Entry,
  Food,
  FoodPref,
  MetaRow,
  PlanEntry,
  PlanTemplate,
  Profile,
  Recipe,
  Theme,
  WaterEntry,
  WeightEntry,
} from './types'
import { STARTER_FOODS, STARTER_VERSION } from '../data/starterFoods'
import { defaultProfile, normalizeProfile } from './profile'
import { parseBackup } from './backup'
import { recipeToFood } from './recipes'

export interface BackupSnapshot {
  id: string
  createdAt: string
  json: string
}

class NutriTrackDatabase extends Dexie {
  foods!: Table<Food, string>
  entries!: Table<Entry, string>
  plans!: Table<PlanEntry, string>
  weights!: Table<WeightEntry, string>
  profile!: Table<Profile, string>
  meta!: Table<MetaRow, string>
  recipes!: Table<Recipe, string>
  water!: Table<WaterEntry, string>
  templates!: Table<PlanTemplate, string>
  foodPrefs!: Table<FoodPref, string>
  backupSnapshots!: Table<BackupSnapshot, string>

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
    this.version(2)
      .stores({
        foods: 'id, name, barcode, source, cachedAt, recipeId',
        entries: 'id, date, meal, foodId, createdAt',
        plans: 'id, date, meal, createdAt',
        weights: 'id, date',
        profile: 'id',
        meta: 'key',
        recipes: 'id, name, updatedAt',
        water: 'id, date, createdAt',
        templates: 'id, name, updatedAt',
        foodPrefs: 'id, lastUsedAt',
        backupSnapshots: 'id, createdAt',
      })
      .upgrade(async (transaction) => {
        const profiles = await transaction.table('profile').toArray()
        for (const profile of profiles) {
          await transaction.table('profile').put(normalizeProfile(profile as Partial<Profile>))
        }
      })
  }
}

export const db = new NutriTrackDatabase()

export { defaultProfile }
export type { BackupData, BackupMode } from './types'

const LAST_BACKUP_KEY = 'lastBackupAt'
const ENTRIES_AT_BACKUP_KEY = 'entriesAtLastBackup'
const BACKUP_REMINDER_DAYS = 7
const BACKUP_REMINDER_ENTRIES = 25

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
  return row?.value === 'dark' ? 'dark' : 'light'
}

export async function saveTheme(theme: Theme): Promise<void> {
  await db.meta.put({ key: 'theme', value: theme })
}

export async function getProfile(): Promise<Profile | undefined> {
  const profile = await db.profile.get('me')
  return profile ? normalizeProfile(profile) : undefined
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profile.put(normalizeProfile(profile))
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
  if (!words.length) return []
  const foods = (await db.foods.toArray()).filter((food) => food.source !== 'recipe')
  const scored = foods
    .map((food) => {
      const haystack = normalize([food.name, food.brand, ...(food.aliases ?? [])].filter(Boolean).join(' '))
      if (!words.every((word) => haystack.includes(word))) return null
      let score = 0
      if (food.source === 'recipe') score += 4
      if (normalize(food.name).startsWith(words.join(' '))) score += 3
      if (food.isCustom) score += 1.5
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
  if (existing?.isCustom && existing.source !== 'recipe') {
    await db.foods.delete(id)
  }
}

export async function getFoodPrefs(): Promise<FoodPref[]> {
  return db.foodPrefs.toArray()
}

export async function getFavoriteFoodIds(): Promise<string[]> {
  const prefs = await db.foodPrefs.toArray()
  return prefs.filter((pref) => pref.favorite).map((pref) => pref.id)
}

export async function getRecentFoodIds(limit = 8): Promise<string[]> {
  const prefs = await db.foodPrefs.orderBy('lastUsedAt').reverse().limit(limit).toArray()
  return prefs.map((pref) => pref.id)
}

export async function touchFoodPref(foodId: string): Promise<void> {
  const existing = await db.foodPrefs.get(foodId)
  await db.foodPrefs.put({
    id: foodId,
    favorite: existing?.favorite ?? false,
    lastUsedAt: new Date().toISOString(),
    useCount: (existing?.useCount ?? 0) + 1,
  })
}

export async function toggleFavorite(foodId: string): Promise<boolean> {
  const existing = await db.foodPrefs.get(foodId)
  const favorite = !(existing?.favorite ?? false)
  await db.foodPrefs.put({
    id: foodId,
    favorite,
    lastUsedAt: existing?.lastUsedAt ?? new Date().toISOString(),
    useCount: existing?.useCount ?? 0,
  })
  return favorite
}

export async function saveRecipe(recipe: Recipe): Promise<void> {
  const next: Recipe = { ...recipe, updatedAt: new Date().toISOString() }
  await db.transaction('rw', [db.recipes, db.foods], async () => {
    await db.recipes.put(next)
    await db.foods.put(recipeToFood(next))
  })
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', [db.recipes, db.foods, db.foodPrefs], async () => {
    await db.recipes.delete(id)
    await db.foods.delete(`recipe-${id}`)
    await db.foodPrefs.delete(`recipe-${id}`)
  })
}

export async function addWater(date: string, ml: number): Promise<WaterEntry> {
  const entry: WaterEntry = {
    id: createId(),
    date,
    ml: Math.max(1, Math.round(ml)),
    createdAt: new Date().toISOString(),
  }
  await db.water.add(entry)
  return entry
}

export async function deleteWater(id: string): Promise<void> {
  await db.water.delete(id)
}

export async function waterForDate(date: string): Promise<WaterEntry[]> {
  return db.water.where('date').equals(date).toArray()
}

export async function saveTemplate(template: PlanTemplate): Promise<void> {
  await db.templates.put({ ...template, updatedAt: new Date().toISOString() })
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id)
}

export async function exportBackup(): Promise<BackupData> {
  const [profile, foods, entries, plans, weights, recipes, water, templates, foodPrefs, theme] = await Promise.all([
    db.profile.get('me'),
    db.foods.toArray(),
    db.entries.toArray(),
    db.plans.toArray(),
    db.weights.toArray(),
    db.recipes.toArray(),
    db.water.toArray(),
    db.templates.toArray(),
    db.foodPrefs.toArray(),
    getTheme(),
  ])
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: profile ? normalizeProfile(profile) : null,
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

export async function importBackup(input: unknown, mode: BackupMode = 'replace'): Promise<BackupData> {
  const data = parseBackup(input)
  await db.transaction(
    'rw',
    [db.foods, db.entries, db.plans, db.weights, db.profile, db.meta, db.recipes, db.water, db.templates, db.foodPrefs],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.foods.clear(),
          db.entries.clear(),
          db.plans.clear(),
          db.weights.clear(),
          db.profile.clear(),
          db.recipes.clear(),
          db.water.clear(),
          db.templates.clear(),
          db.foodPrefs.clear(),
        ])
      }

      if (data.profile) {
        if (mode === 'merge') {
          const existing = await db.profile.get('me')
          if (!existing || (data.profile.updatedAt || '') >= (existing.updatedAt || '')) {
            await db.profile.put(data.profile)
          }
        } else {
          await db.profile.put(data.profile)
        }
      }

      if (data.foods.length) await db.foods.bulkPut(data.foods)
      if (data.entries.length) await db.entries.bulkPut(data.entries)
      if (data.plans.length) await db.plans.bulkPut(data.plans)
      if (data.weights.length) await db.weights.bulkPut(data.weights)
      if (data.recipes.length) await db.recipes.bulkPut(data.recipes)
      if (data.water.length) await db.water.bulkPut(data.water)
      if (data.templates.length) await db.templates.bulkPut(data.templates)
      if (data.foodPrefs.length) await db.foodPrefs.bulkPut(data.foodPrefs)

      if (mode === 'replace') {
        await db.meta.put({ key: 'theme', value: data.theme })
        await db.meta.delete('starterVersion')
      }
    },
  )
  await ensureSeeded()
  return data
}

export async function resetEverything(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.foods,
      db.entries,
      db.plans,
      db.weights,
      db.profile,
      db.meta,
      db.recipes,
      db.water,
      db.templates,
      db.foodPrefs,
      db.backupSnapshots,
    ],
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
        db.templates.clear(),
        db.foodPrefs.clear(),
        db.backupSnapshots.clear(),
      ])
    },
  )
  await ensureSeeded()
}

export interface BackupStatus {
  lastBackupAt: string | null
  entriesSinceBackup: number
  needsBackup: boolean
}

export async function backupStatus(): Promise<BackupStatus> {
  const [last, entriesAt, entriesNow] = await Promise.all([
    db.meta.get(LAST_BACKUP_KEY),
    db.meta.get(ENTRIES_AT_BACKUP_KEY),
    db.entries.count(),
  ])
  const lastBackupAt = last?.value ?? null
  const entriesSinceBackup = Math.max(0, entriesNow - (Number(entriesAt?.value ?? 0) || 0))
  const days = lastBackupAt ? (Date.now() - Date.parse(lastBackupAt)) / 86_400_000 : Infinity
  return {
    lastBackupAt,
    entriesSinceBackup,
    needsBackup:
      entriesNow > 0 &&
      (!lastBackupAt || days >= BACKUP_REMINDER_DAYS || entriesSinceBackup >= BACKUP_REMINDER_ENTRIES),
  }
}

export async function markBackupDone(): Promise<void> {
  const now = new Date().toISOString()
  const count = await db.entries.count()
  await db.meta.bulkPut([
    { key: LAST_BACKUP_KEY, value: now },
    { key: ENTRIES_AT_BACKUP_KEY, value: String(count) },
  ])
}

export async function createBackupSnapshot(): Promise<BackupSnapshot> {
  const data = await exportBackup()
  const snapshot: BackupSnapshot = {
    id: createId(),
    createdAt: new Date().toISOString(),
    json: JSON.stringify(data),
  }
  await db.backupSnapshots.add(snapshot)
  const all = await db.backupSnapshots.orderBy('createdAt').reverse().toArray()
  for (const old of all.slice(3)) {
    await db.backupSnapshots.delete(old.id)
  }
  return snapshot
}

export async function listBackupSnapshots(): Promise<BackupSnapshot[]> {
  return db.backupSnapshots.orderBy('createdAt').reverse().toArray()
}

export async function restoreBackupSnapshot(id: string): Promise<void> {
  const snapshot = await db.backupSnapshots.get(id)
  if (!snapshot) throw new Error('Снимок резервной копии не найден.')
  const data = JSON.parse(snapshot.json) as unknown
  await importBackup(data, 'replace')
}
