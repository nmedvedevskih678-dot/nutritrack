import { describe, expect, it } from 'vitest'
import { STARTER_FOODS } from './starterFoods'

describe('starter food database', () => {
  it('contains exactly 1000 products', () => {
    expect(STARTER_FOODS).toHaveLength(1000)
  })

  it('has unique ids and names', () => {
    expect(new Set(STARTER_FOODS.map((food) => food.id)).size).toBe(STARTER_FOODS.length)

    const names = STARTER_FOODS.map((food) => food.name.trim().toLocaleLowerCase('ru-RU'))
    expect(new Set(names).size).toBe(names.length)
  })

  it('has valid nutrition values', () => {
    for (const food of STARTER_FOODS) {
      expect(Number.isFinite(food.kcal100), food.name).toBe(true)
      expect(food.kcal100, food.name).toBeGreaterThanOrEqual(0)
      expect(food.kcal100, food.name).toBeLessThanOrEqual(900)
      for (const value of [food.protein100, food.fat100, food.carbs100]) {
        expect(Number.isFinite(value), food.name).toBe(true)
        expect(value, food.name).toBeGreaterThanOrEqual(0)
        expect(value, food.name).toBeLessThanOrEqual(100)
      }
    }
  })
})
