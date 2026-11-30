import { describe, expect, it } from 'vitest'
import { normalizeOffProduct } from './foodApi'

describe('Open Food Facts normalization', () => {
  it('maps a product with kcal per 100 g', () => {
    const food = normalizeOffProduct({
      code: '4600000000017',
      product_name: 'Куриная грудка',
      product_name_ru: 'Куриная грудка охлаждённая',
      brands: 'Мираторг, Агро',
      serving_quantity: '150',
      nutriments: {
        'energy-kcal_100g': 165,
        proteins_100g: 31,
        fat_100g: 3.6,
        carbohydrates_100g: 0,
      },
    })
    expect(food).toMatchObject({
      id: 'off-4600000000017',
      name: 'Куриная грудка охлаждённая',
      brand: 'Мираторг',
      barcode: '4600000000017',
      source: 'off',
      kcal100: 165,
      protein100: 31,
      fat100: 3.6,
      carbs100: 0,
      servingGrams: 150,
      isCustom: false,
    })
  })

  it('converts energy from kJ', () => {
    const food = normalizeOffProduct({
      code: '1',
      product_name: 'Тест',
      nutriments: { 'energy-kj_100g': 1000 },
    })
    expect(food?.kcal100).toBe(239)
  })

  it('converts per-serving energy to 100 g', () => {
    const food = normalizeOffProduct({
      code: '2',
      product_name: 'Батончик',
      serving_quantity: 30,
      nutriments: { 'energy-kcal_serving': 120, proteins_100g: 5 },
    })
    expect(food?.kcal100).toBe(400)
    expect(food?.servingGrams).toBe(30)
  })

  it('skips products without a name or calories', () => {
    expect(normalizeOffProduct({ code: '3', nutriments: { 'energy-kcal_100g': 100 } })).toBeNull()
    expect(normalizeOffProduct({ code: '4', product_name: 'Пусто', nutriments: {} })).toBeNull()
  })
})
