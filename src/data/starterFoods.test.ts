import { describe, expect, it } from 'vitest'
import { STARTER_FOODS, STARTER_VERSION } from './starterFoods'

describe('product catalog', () => {
  it('contains the curated base, drinks and the imported branded catalog', () => {
    expect(STARTER_VERSION).toBe(3)
    expect(STARTER_FOODS.length).toBeGreaterThan(1300)
    expect(STARTER_FOODS.some((food) => food.id.startsWith('starter-'))).toBe(true)
    expect(STARTER_FOODS.some((food) => food.id.startsWith('drink-'))).toBe(true)
    expect(STARTER_FOODS.some((food) => food.id.startsWith('catalog-'))).toBe(true)
    expect(STARTER_FOODS.some((food) => food.name.includes('TEOS'))).toBe(true)
    expect(STARTER_FOODS.some((food) => food.name === 'Борщ')).toBe(true)
    expect(STARTER_FOODS.filter((food) => food.unit === 'ml').length).toBeGreaterThan(250)
    expect(STARTER_FOODS.some((food) => food.name === 'Вода питьевая' && food.unit === 'ml')).toBe(true)
  })

  it('has unique ids and valid calories for every product', () => {
    const ids = new Set(STARTER_FOODS.map((food) => food.id))
    expect(ids.size).toBe(STARTER_FOODS.length)
    expect(STARTER_FOODS.every((food) => food.kcal100 >= 0 && food.kcal100 <= 1000)).toBe(true)
    expect(STARTER_FOODS.filter((food) => food.unit !== 'ml').every((food) => food.kcal100 > 0)).toBe(true)
    expect(STARTER_FOODS.every((food) => food.name.trim().length > 0)).toBe(true)
  })
})
