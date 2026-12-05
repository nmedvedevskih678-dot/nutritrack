import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addCustomFood,
  db,
  deleteCustomFood,
  ensureSeeded,
  exportBackup,
  getFoodByBarcode,
  importBackup,
  saveTheme,
  searchLocalFoods,
} from './db'
import type { Food } from './types'

const custom: Food = {
  id: 'custom-test',
  name: 'Тестовый протеиновый батончик',
  brand: 'Test',
  barcode: '9990001112223',
  source: 'custom',
  kcal100: 350,
  protein100: 30,
  fat100: 10,
  carbs100: 35,
  isCustom: true,
  cachedAt: new Date().toISOString(),
}

describe('local database', () => {
  beforeAll(async () => {
    await db.delete()
    await db.open()
    await ensureSeeded()
  })

  afterAll(() => {
    db.close()
  })

  it('seeds the starter catalog', async () => {
    expect(await db.foods.count()).toBeGreaterThan(100)
    const results = await searchLocalFoods('куриная грудка')
    expect(results[0]?.name.toLowerCase()).toContain('куриная')
  })

  it('stores and finds a custom food by search and barcode', async () => {
    await addCustomFood(custom)
    const results = await searchLocalFoods('протеиновый батончик')
    expect(results.some((food) => food.id === custom.id)).toBe(true)
    expect((await getFoodByBarcode(custom.barcode!))?.id).toBe(custom.id)
  })

  it('exports and restores a backup', async () => {
    await saveTheme('light')
    const backup = await exportBackup()
    expect(backup.version).toBe(2)
    expect(backup.theme).toBe('light')
    expect(backup.foods.some((food) => food.id === custom.id)).toBe(true)

    await db.foods.clear()
    await db.meta.clear()
    await importBackup(backup)
    expect((await getFoodByBarcode(custom.barcode!))?.name).toBe(custom.name)
    expect((await db.meta.get('theme'))?.value).toBe('light')
  })

  it('keeps imported recipes out of the product search', async () => {
    const recipes = await db.foods.where('source').equals('recipe').count()
    expect(recipes).toBeGreaterThan(90)
    const results = await searchLocalFoods('Борщ')
    expect(results.some((food) => food.source === 'recipe')).toBe(false)
    const stored = await db.foods.filter((food) => food.name === 'Борщ').first()
    expect(stored?.source).toBe('recipe')
  })

  it('deletes only custom foods', async () => {
    await deleteCustomFood(custom.id)
    expect(await db.foods.get(custom.id)).toBeUndefined()
    const starter = await db.foods.where('source').equals('starter').first()
    expect(starter).toBeTruthy()
    await deleteCustomFood(starter!.id)
    expect(await db.foods.get(starter!.id)).toBeTruthy()
  })
})
