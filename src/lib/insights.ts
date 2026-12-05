import type { Entry, Targets, WaterEntry, WeightEntry } from './types'
import { addDays, parseDateKey } from './date'
import { round } from './format'

export interface DayInsight {
  date: string
  kcal: number
  protein: number
  fat: number
  carbs: number
  waterMl: number
  weightKg?: number
}

export interface InsightsSummary {
  start: string
  end: string
  periodDays: number
  daysWithData: number
  days: DayInsight[]
  averageKcal: number
  averageProtein: number
  daysOnTarget: number
  daysOver: number
  daysUnder: number
  streak: number
  waterAverage: number
  waterTotal: number
  weightStart: number | null
  weightEnd: number | null
  weightChange: number | null
  bestDay: DayInsight | null
  worstDay: DayInsight | null
}

interface BuildInsightsInput {
  start: string
  end: string
  entries: Entry[]
  water: WaterEntry[]
  weights: WeightEntry[]
  targets: Targets
}

export function buildInsights({ start, end, entries, water, weights, targets }: BuildInsightsInput): InsightsSummary {
  const byDate = new Map<string, DayInsight>()
  let cursor = start
  let guard = 0
  while (cursor <= end && guard < 800) {
    byDate.set(cursor, { date: cursor, kcal: 0, protein: 0, fat: 0, carbs: 0, waterMl: 0 })
    cursor = addDays(cursor, 1)
    guard += 1
  }

  for (const entry of entries) {
    const day = byDate.get(entry.date)
    if (!day) continue
    day.kcal += entry.kcal
    day.protein += entry.protein
    day.fat += entry.fat
    day.carbs += entry.carbs
  }
  for (const item of water) {
    const day = byDate.get(item.date)
    if (day) day.waterMl += item.ml
  }
  for (const item of weights) {
    const day = byDate.get(item.date)
    if (day) day.weightKg = item.weightKg
  }

  const days = [...byDate.values()].map((day) => ({
    ...day,
    kcal: round(day.kcal, 1),
    protein: round(day.protein, 1),
    fat: round(day.fat, 1),
    carbs: round(day.carbs, 1),
  }))
  const withData = days.filter((day) => day.kcal > 0 || day.waterMl > 0 || day.weightKg !== undefined)
  const withFood = days.filter((day) => day.kcal > 0)
  const averageKcal = withFood.length ? withFood.reduce((sum, day) => sum + day.kcal, 0) / withFood.length : 0
  const averageProtein = withFood.length ? withFood.reduce((sum, day) => sum + day.protein, 0) / withFood.length : 0
  const daysOnTarget = withFood.filter((day) => day.kcal >= targets.calories * 0.9 && day.kcal <= targets.calories * 1.1).length
  const daysOver = withFood.filter((day) => day.kcal > targets.calories * 1.1).length
  const daysUnder = withFood.filter((day) => day.kcal < targets.calories * 0.9).length

  let streak = 0
  let streakCursor = end
  while (guard < 1600) {
    const day = byDate.get(streakCursor)
    if (!day || (day.kcal <= 0 && day.waterMl <= 0 && day.weightKg === undefined)) break
    streak += 1
    streakCursor = addDays(streakCursor, -1)
    guard += 1
  }

  const sortedWeights = weights
    .filter((item) => item.date >= start && item.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
  const weightStart = sortedWeights.length ? sortedWeights[0].weightKg : null
  const weightEnd = sortedWeights.length ? sortedWeights[sortedWeights.length - 1].weightKg : null

  const withDataSorted = [...withFood].sort((a, b) => Math.abs(a.kcal - targets.calories) - Math.abs(b.kcal - targets.calories))
  const bestDay = withDataSorted[0] ?? null
  const worstDay = withDataSorted[withDataSorted.length - 1] ?? null
  const waterTotal = water.filter((item) => item.date >= start && item.date <= end).reduce((sum, item) => sum + item.ml, 0)
  const periodDays = Math.max(1, Math.round((parseDateKey(end).getTime() - parseDateKey(start).getTime()) / 86_400_000) + 1)

  return {
    start,
    end,
    periodDays,
    daysWithData: withData.length,
    days,
    averageKcal: round(averageKcal, 0),
    averageProtein: round(averageProtein, 0),
    daysOnTarget,
    daysOver,
    daysUnder,
    streak,
    waterAverage: round(waterTotal / periodDays, 0),
    waterTotal,
    weightStart,
    weightEnd,
    weightChange: weightStart !== null && weightEnd !== null ? round(weightEnd - weightStart, 1) : null,
    bestDay,
    worstDay,
  }
}
