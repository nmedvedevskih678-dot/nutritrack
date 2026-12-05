import { describe, expect, it } from 'vitest'
import { ingredientFromFood, recipeComplete, recipeNutrition, recipeToFood } from './recipes'
import type { Food, Recipe } from './types'

const ingredient = (name: string, grams: number, kcal100: number, protein100 = 0, fat100 = 0, carbs100 = 0) => ({
  foodName: name,
  grams,
  kcal100,
  protein100,
  fat100,
  carbs100,
})

const recipe: Recipe = {
  id: 'soup',
  name: 'Суп',
  servings: 2,
  rawWeightG: 0,
  cookedWeightG: 800,
  ingredients: [ingredient('Картофель', 400, 77, 2, 0.4, 16), ingredient('Курица', 400, 165, 31, 3.6, 0)],
  createdAt: '',
  updatedAt: '',
}

describe('recipes', () => {
  it('counts totals, per 100 g and per serving with cooked weight', () => {
    const nutrition = recipeNutrition(recipe)
    expect(nutrition.totals.kcal).toBeCloseTo(968, 1)
    expect(nutrition.effectiveWeightG).toBe(800)
    expect(nutrition.per100.kcal).toBeCloseTo(121, 1)
    expect(nutrition.perServing.kcal).toBeCloseTo(484, 1)
    expect(nutrition.servings).toBe(2)
  })

  it('falls back to raw weight when cooked weight is empty', () => {
    const nutrition = recipeNutrition({ ...recipe, cookedWeightG: null })
    expect(nutrition.effectiveWeightG).toBe(800)
    expect(nutrition.per100.kcal).toBeCloseTo(121, 1)
  })

  it('creates a searchable food from a recipe', () => {
    const food = recipeToFood(recipe)
    expect(food.id).toBe('recipe-soup')
    expect(food.source).toBe('recipe')
    expect(food.recipeId).toBe('soup')
    expect(food.servingGrams).toBe(400)
    expect(food.kcal100).toBeCloseTo(121, 1)
  })

  it('builds an ingredient snapshot from a food', () => {
    const food: Food = {
      id: 'f1',
      name: 'Курица',
      source: 'starter',
      kcal100: 165,
      protein100: 31,
      fat100: 3.6,
      carbs100: 0,
      isCustom: false,
      cachedAt: '',
    }
    expect(ingredientFromFood(food, 150)).toMatchObject({ foodId: 'f1', foodName: 'Курица', grams: 150, kcal100: 165 })
  })

  it('validates recipe completeness', () => {
    expect(recipeComplete(recipe)).toBe(true)
    expect(recipeComplete({ ...recipe, name: '  ' })).toBe(false)
    expect(recipeComplete({ ...recipe, ingredients: [] })).toBe(false)
  })
})
