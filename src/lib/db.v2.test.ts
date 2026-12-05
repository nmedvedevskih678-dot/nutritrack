import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addWater,
  backupStatus,
  createBackupSnapshot,
  db,
  deleteRecipe,
  ensureSeeded,
  exportBackup,
  importBackup,
  listBackupSnapshots,
  markBackupDone,
  restoreBackupSnapshot,
  saveRecipe,
  waterForDate,
} from './db'
import { recipeToFood } from './recipes'
import type { Entry, Recipe } from './types'

const recipe: Recipe = {
  id: 'r-test',
  name: 'Тестовый суп',
  servings: 2,
  rawWeightG: 200,
  cookedWeightG: 250,
  ingredients: [
    { foodName: 'Рис', grams: 200, kcal100: 130, protein100: 2.7, fat100: 0.3, carbs100: 28 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const entry = (id: string): Entry => ({
  id,
  date: '2026-01-01',
  meal: 'lunch',
  foodName: 'Рис',
  grams: 100,
  kcal100: 130,
  protein100: 2.7,
  fat100: 0.3,
  carbs100: 28,
  kcal: 130,
  protein: 2.7,
  fat: 0.3,
  carbs: 28,
  createdAt: '2026-01-01T12:00:00.000Z',
})

describe('v2 database', () => {
  beforeAll(async () => {
    await db.delete()
    await db.open()
    await ensureSeeded()
  })

  afterAll(() => {
    db.close()
  })

  it('saves a recipe as a searchable food', async () => {
    await saveRecipe(recipe)
    expect(await db.recipes.get(recipe.id)).toBeTruthy()
    const food = await db.foods.get(`recipe-${recipe.id}`)
    expect(food?.source).toBe('recipe')
    expect(food?.kcal100).toBeCloseTo(recipeToFood(recipe).kcal100, 1)
  })

  it('removes the linked food when a recipe is deleted', async () => {
    await deleteRecipe(recipe.id)
    expect(await db.recipes.get(recipe.id)).toBeUndefined()
    expect(await db.foods.get(`recipe-${recipe.id}`)).toBeUndefined()
  })

  it('adds and reads water entries by date', async () => {
    await addWater('2026-01-02', 250)
    await addWater('2026-01-02', 500)
    const water = await waterForDate('2026-01-02')
    expect(water.reduce((sum, item) => sum + item.ml, 0)).toBe(750)
  })

  it('tracks whether a backup is needed', async () => {
    await db.entries.add(entry('e-status'))
    expect((await backupStatus()).needsBackup).toBe(true)
    await markBackupDone()
    const status = await backupStatus()
    expect(status.needsBackup).toBe(false)
    expect(status.entriesSinceBackup).toBe(0)
  })

  it('exports and merges a v2 backup', async () => {
    await saveRecipe({ ...recipe, id: 'r-backup' })
    const backup = await exportBackup()
    expect(backup.version).toBe(2)
    expect(backup.recipes.some((item) => item.id === 'r-backup')).toBe(true)

    await db.entries.add(entry('e-merge'))
    await importBackup(backup, 'merge')
    expect(await db.entries.get('e-status')).toBeTruthy()
    expect(await db.entries.get('e-merge')).toBeTruthy()
    expect(await db.recipes.get('r-backup')).toBeTruthy()
  })

  it('creates and restores a local snapshot', async () => {
    const snapshot = await createBackupSnapshot()
    expect(snapshot.json.length).toBeGreaterThan(100)
    expect((await listBackupSnapshots()).length).toBeGreaterThan(0)

    await db.entries.clear()
    await db.recipes.clear()
    await restoreBackupSnapshot(snapshot.id)
    expect(await db.entries.get('e-status')).toBeTruthy()
    expect(await db.recipes.get('r-backup')).toBeTruthy()
  })
})
