import { describe, expect, it } from 'vitest'
import { STARTER_FOODS } from './starterFoods'
import { STARTER_RECIPES } from './starterRecipes'
import { recipeTotals } from '../lib/recipes'

describe('STARTER_RECIPES', () => {
  const foodIds = new Set(STARTER_FOODS.map((food) => food.id))

  it('contains the home recipe book', () => {
    expect(STARTER_RECIPES.length).toBeGreaterThanOrEqual(25)
  })

  it('uses unique recipe ids', () => {
    expect(new Set(STARTER_RECIPES.map((recipe) => recipe.id)).size).toBe(STARTER_RECIPES.length)
  })

  it('builds every dish from real ingredients', () => {
    for (const recipe of STARTER_RECIPES) {
      expect(recipe.ingredients.length, recipe.name).toBeGreaterThan(1)
      for (const ingredient of recipe.ingredients) {
        expect(ingredient.grams, `${recipe.name}: ${ingredient.foodName}`).toBeGreaterThan(0)
        expect(ingredient.foodId && foodIds.has(ingredient.foodId), `${recipe.name}: ${ingredient.foodName}`).toBe(true)
      }
      expect(recipeTotals(recipe).kcal, recipe.name).toBeGreaterThan(0)
    }
  })

  it('has steps and positive serving weights', () => {
    for (const recipe of STARTER_RECIPES) {
      expect(recipe.steps?.length, recipe.name).toBeGreaterThan(0)
      expect(recipe.cookedGrams, recipe.name).toBeGreaterThan(0)
      expect(recipe.servingGrams, recipe.name).toBeGreaterThan(0)
    }
  })
})
