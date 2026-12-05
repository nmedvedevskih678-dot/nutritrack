import { describe, expect, it } from 'vitest'
import { parseBackup } from './backup'
import type { BackupDataV1 } from './types'

const v1: BackupDataV1 = {
  version: 1,
  exportedAt: '2026-01-01T00:00:00.000Z',
  profile: {
    id: 'me',
    sex: 'female',
    age: 34,
    heightCm: 168,
    weightKg: 64,
    activity: 'moderate',
    goal: 'lose',
    manualCalories: null,
    proteinPerKg: 1.8,
    fatPercent: 0.27,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as BackupDataV1['profile'],
  foods: [
    {
      id: 'custom-1',
      name: 'Свой продукт',
      source: 'custom',
      kcal100: 100,
      protein100: 10,
      fat100: 2,
      carbs100: 5,
      isCustom: true,
      cachedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  entries: [
    {
      id: 'e1',
      date: '2026-01-01',
      meal: 'breakfast',
      foodName: 'Свой продукт',
      grams: 100,
      kcal100: 100,
      protein100: 10,
      fat100: 2,
      carbs100: 5,
      kcal: 100,
      protein: 10,
      fat: 2,
      carbs: 5,
      createdAt: '2026-01-01T08:00:00.000Z',
    },
  ],
  plans: [],
  weights: [],
  theme: 'dark',
}

describe('backup parsing', () => {
  it('migrates a v1 backup and fills new profile fields', () => {
    const parsed = parseBackup(v1)
    expect(parsed.version).toBe(2)
    expect(parsed.theme).toBe('dark')
    expect(parsed.profile?.waterGoalMl).toBe(2000)
    expect(parsed.profile?.firstDayOfWeek).toBe(1)
    expect(parsed.recipes).toEqual([])
    expect(parsed.water).toEqual([])
    expect(parsed.foodPrefs).toEqual([])
    expect(parsed.entries).toHaveLength(1)
  })

  it('rejects unknown versions and broken payloads', () => {
    expect(() => parseBackup({ version: 99 })).toThrow()
    expect(() => parseBackup(null)).toThrow()
    expect(() => parseBackup({ version: 2, foods: [] })).toThrow()
  })

  it('drops invalid rows instead of corrupting data', () => {
    const parsed = parseBackup({
      version: 2,
      profile: v1.profile,
      foods: [{ id: 'bad' }, { id: 'ok', name: 'Рис', kcal100: 130 }],
      entries: [{ id: 'bad-entry' }],
      plans: [],
      weights: [],
    })
    expect(parsed.foods.map((food) => food.id)).toEqual(['ok'])
    expect(parsed.entries).toEqual([])
  })
})
