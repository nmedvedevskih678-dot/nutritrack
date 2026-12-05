import { describe, expect, it } from 'vitest'
import {
  calculateBmi,
  calculateBmr,
  calculateGoalProjection,
  calculateTargets,
  calculateTdee,
  calculateWaterGoal,
  nutritionForGrams,
  profileComplete,
  remainingCalories,
  totalsFor,
} from './nutrition'
import type { Profile } from './types'

const male: Profile = {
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
  goalRateKgPerWeek: 0.5,
  goalDate: null,
  waterGoalMl: 2000,
  waterGoalMode: 'fixed',
  firstDayOfWeek: 1,
  createdAt: '',
  updatedAt: '',
}

describe('nutrition calculations', () => {
  it('calculates Mifflin-St Jeor BMR and TDEE', () => {
    expect(calculateBmr(male)).toBeCloseTo(1698.75, 2)
    expect(calculateTdee(male)).toBeCloseTo(2633.06, 2)
  })

  it('calculates maintain targets', () => {
    const targets = calculateTargets(male)
    expect(targets.calories).toBe(2630)
    expect(targets.protein).toBe(135)
    expect(targets.fat).toBe(79)
    expect(targets.carbs).toBe(345)
    expect(targets.bmr).toBe(1699)
    expect(targets.tdee).toBe(2633)
  })

  it('applies lose and gain goals', () => {
    expect(calculateTargets({ ...male, goal: 'lose' }).calories).toBe(2240)
    expect(calculateTargets({ ...male, goal: 'gain' }).calories).toBe(2900)
  })

  it('uses manual calories and respects the minimum', () => {
    expect(calculateTargets({ ...male, manualCalories: 3100 }).calories).toBe(3100)
    const tiny: Profile = {
      ...male,
      sex: 'female',
      age: 70,
      heightCm: 150,
      weightKg: 45,
      activity: 'sedentary',
      goal: 'lose',
    }
    expect(calculateTargets(tiny).calories).toBe(1200)
  })

  it('scales food values per grams', () => {
    const food = { kcal100: 165, protein100: 31, fat100: 3.6, carbs100: 0 }
    expect(nutritionForGrams(food, 150)).toEqual({
      kcal: 247.5,
      protein: 46.5,
      fat: 5.4,
      carbs: 0,
    })
  })

  it('sums entries and calculates remaining calories', () => {
    const totals = totalsFor([
      { kcal: 100.5, protein: 10.2, fat: 2.4, carbs: 12.1 },
      { kcal: 250, protein: 20, fat: 8, carbs: 30 },
    ])
    expect(totals).toEqual({ kcal: 350.5, protein: 30.2, fat: 10.4, carbs: 42.1 })
    expect(remainingCalories(calculateTargets(male), totals)).toBe(2280)
  })

  it('validates a completed profile', () => {
    expect(profileComplete(male)).toBe(true)
    expect(profileComplete(undefined)).toBe(false)
    expect(profileComplete({ ...male, weightKg: 0 })).toBe(false)
  })

  it('calculates fixed and weight-based water goals', () => {
    expect(calculateWaterGoal({ waterGoalMode: 'fixed', waterGoalMl: 2000, weightKg: 75 })).toBe(2000)
    expect(calculateWaterGoal({ waterGoalMode: 'weight', waterGoalMl: 2000, weightKg: 75 })).toBe(2250)
    expect(calculateWaterGoal({ waterGoalMode: 'weight', waterGoalMl: 2000, weightKg: 200 })).toBe(4000)
  })

  it('calculates BMI and goal projection', () => {
    expect(calculateBmi({ heightCm: 175, weightKg: 75 })).toBe(24.5)
    expect(calculateBmi({ heightCm: 0, weightKg: 75 })).toBe(0)
    const projection = calculateGoalProjection({ ...male, targetWeightKg: 70, goalRateKgPerWeek: 0.5, goalDate: null })
    expect(projection?.direction).toBe('lose')
    expect(projection?.deltaKg).toBe(-5)
    expect(projection?.weeks).toBe(10)
    expect(projection?.aggressive).toBe(false)
    expect(calculateGoalProjection({ ...male, targetWeightKg: null })).toBeNull()
  })

  it('warns about an aggressive goal rate', () => {
    const projection = calculateGoalProjection({ ...male, targetWeightKg: 70, goalRateKgPerWeek: 1.2 })
    expect(projection?.aggressive).toBe(true)
  })
})
