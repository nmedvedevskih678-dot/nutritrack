import { describe, expect, it } from 'vitest'
import { buildInsights } from './insights'
import type { Entry, Targets, WaterEntry, WeightEntry } from './types'

const targets: Targets = { calories: 2200, protein: 140, fat: 70, carbs: 250, bmr: 1600, tdee: 2200 }

const entry = (date: string, kcal: number, protein = 100): Entry => ({
  id: `e-${date}`,
  date,
  meal: 'lunch',
  foodName: 'Еда',
  grams: 100,
  kcal100: kcal,
  protein100: protein,
  fat100: 10,
  carbs100: 20,
  kcal,
  protein,
  fat: 10,
  carbs: 20,
  createdAt: `${date}T12:00:00.000Z`,
})

const water: WaterEntry[] = [
  { id: 'w1', date: '2026-01-01', ml: 700, createdAt: '2026-01-01T10:00:00.000Z' },
  { id: 'w2', date: '2026-01-02', ml: 300, createdAt: '2026-01-02T10:00:00.000Z' },
]

const weights: WeightEntry[] = [
  { id: 'wt1', date: '2026-01-01', weightKg: 80, createdAt: '2026-01-01T08:00:00.000Z' },
  { id: 'wt2', date: '2026-01-07', weightKg: 79, createdAt: '2026-01-07T08:00:00.000Z' },
]

describe('insights', () => {
  it('summarises a period', () => {
    const summary = buildInsights({
      start: '2026-01-01',
      end: '2026-01-07',
      entries: [entry('2026-01-01', 2000), entry('2026-01-02', 2500)],
      water,
      weights,
      targets,
    })
    expect(summary.periodDays).toBe(7)
    expect(summary.days).toHaveLength(7)
    expect(summary.averageKcal).toBe(2250)
    expect(summary.daysOnTarget).toBe(1)
    expect(summary.daysOver).toBe(1)
    expect(summary.daysUnder).toBe(0)
    expect(summary.waterTotal).toBe(1000)
    expect(summary.waterAverage).toBe(143)
    expect(summary.weightChange).toBe(-1)
    expect(summary.streak).toBe(1)
  })

  it('handles an empty period', () => {
    const summary = buildInsights({
      start: '2026-02-01',
      end: '2026-02-07',
      entries: [],
      water: [],
      weights: [],
      targets,
    })
    expect(summary.daysWithData).toBe(0)
    expect(summary.averageKcal).toBe(0)
    expect(summary.weightChange).toBeNull()
    expect(summary.bestDay).toBeNull()
  })
})
