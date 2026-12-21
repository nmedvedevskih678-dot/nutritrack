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
  removeDiaryEntry,
  resetEverything,
  saveReminderSettings,
  saveTheme,
  searchLocalFoods,
  transferPlan,
} from './db'
import type { Food, PlanEntry } from './types'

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

  it('deletes only custom foods', async () => {
    await deleteCustomFood(custom.id)
    expect(await db.foods.get(custom.id)).toBeUndefined()
    const starter = await db.foods.where('source').equals('starter').first()
    expect(starter).toBeTruthy()
    await deleteCustomFood(starter!.id)
    expect(await db.foods.get(starter!.id)).toBeTruthy()
  })

  it('rejects invalid backups before changing data', async () => {
    const count = await db.foods.count()
    await expect(importBackup({} as never)).rejects.toThrow('Invalid backup')
    expect(await db.foods.count()).toBe(count)
  })

  it('backs up shopping and reminders and clears shopping on reset', async () => {
    await db.shopping.put({ id: 'shop', name: 'Молоко', quantity: 200, unit: 'ml', checked: false, createdAt: 'now' })
    await saveReminderSettings({ enabled: true, time: '19:30' })
    const backup = await exportBackup()
    await resetEverything()
    expect(await db.shopping.count()).toBe(0)
    await importBackup(backup)
    expect((await db.shopping.get('shop'))?.quantity).toBe(200)
    expect((await db.meta.get('reminders'))?.value).toContain('19:30')
  })

  it('transfers a plan only once even with concurrent requests', async () => {
    const plan: PlanEntry = {
      id: 'plan-test', date: '2026-01-01', meal: 'lunch', foodName: 'Рис', grams: 100,
      kcal100: 100, protein100: 2, fat100: 1, carbs100: 20,
      kcal: 100, protein: 2, fat: 1, carbs: 20, done: false, createdAt: 'now',
    }
    await db.plans.put(plan)
    const results = await Promise.all([transferPlan(plan.id), transferPlan(plan.id)])
    expect(results.sort()).toEqual([false, true])
    const linked = (await db.plans.get(plan.id))?.diaryEntryId
    expect(linked).toBeTruthy()
    await removeDiaryEntry(linked!)
    expect((await db.plans.get(plan.id))?.diaryEntryId).toBeUndefined()
    expect(await transferPlan(plan.id)).toBe(true)
  })

  it('invalidates the search catalog when foods change', async () => {
    await searchLocalFoods('уникальный тест')
    await db.foods.put({ ...custom, id: 'cache-test', name: 'Уникальный тест' })
    expect((await searchLocalFoods('уникальный тест')).some((food) => food.id === 'cache-test')).toBe(true)
    await db.foods.delete('cache-test')
    expect((await searchLocalFoods('уникальный тест')).some((food) => food.id === 'cache-test')).toBe(false)
  })
})
