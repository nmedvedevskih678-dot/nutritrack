import { round } from './format'
import type { Food, Recipe, RecipeIngredient, Totals } from './types'

export interface RecipeNutrition {
  totals: Totals
  rawWeightG: number
  effectiveWeightG: number
  per100: Totals
  perServing: Totals
  servings: number
}

const zeroTotals = (): Totals => ({ kcal: 0, protein: 0, fat: 0, carbs: 0 })

export function ingredientNutrition(ingredient: RecipeIngredient): Totals {
  const factor = Math.max(0, ingredient.grams) / 100
  return {
    kcal: round(ingredient.kcal100 * factor, 1),
    protein: round(ingredient.protein100 * factor, 1),
    fat: round(ingredient.fat100 * factor, 1),
    carbs: round(ingredient.carbs100 * factor, 1),
  }
}

export function recipeTotals(recipe: Pick<Recipe, 'ingredients'>): Totals {
  return recipe.ingredients.reduce((totals, ingredient) => {
    const part = ingredientNutrition(ingredient)
    return {
      kcal: round(totals.kcal + part.kcal, 1),
      protein: round(totals.protein + part.protein, 1),
      fat: round(totals.fat + part.fat, 1),
      carbs: round(totals.carbs + part.carbs, 1),
    }
  }, zeroTotals())
}

export function recipeNutrition(recipe: Recipe): RecipeNutrition {
  const totals = recipeTotals(recipe)
  const ingredientsWeight = recipe.ingredients.reduce((sum, item) => sum + item.grams, 0)
  const rawWeightG = Math.max(1, ingredientsWeight || recipe.rawWeightG)
  const effectiveWeightG = recipe.cookedWeightG && recipe.cookedWeightG > 0 ? recipe.cookedWeightG : rawWeightG
  const servings = Math.max(1, recipe.servings)
  const per100: Totals = {
    kcal: round((totals.kcal / effectiveWeightG) * 100, 1),
    protein: round((totals.protein / effectiveWeightG) * 100, 1),
    fat: round((totals.fat / effectiveWeightG) * 100, 1),
    carbs: round((totals.carbs / effectiveWeightG) * 100, 1),
  }
  const perServing: Totals = {
    kcal: round(totals.kcal / servings, 1),
    protein: round(totals.protein / servings, 1),
    fat: round(totals.fat / servings, 1),
    carbs: round(totals.carbs / servings, 1),
  }
  return { totals, rawWeightG, effectiveWeightG, per100, perServing, servings }
}

export function ingredientFromFood(food: Food, grams: number): RecipeIngredient {
  return {
    foodId: food.id,
    foodName: food.name,
    grams,
    kcal100: food.kcal100,
    protein100: food.protein100,
    fat100: food.fat100,
    carbs100: food.carbs100,
    unit: food.unit,
  }
}

export function recipeToFood(recipe: Recipe): Food {
  const nutrition = recipeNutrition(recipe)
  return {
    id: `recipe-${recipe.id}`,
    name: recipe.name,
    source: 'recipe',
    sourceId: recipe.id,
    recipeId: recipe.id,
    kcal100: nutrition.per100.kcal,
    protein100: nutrition.per100.protein,
    fat100: nutrition.per100.fat,
    carbs100: nutrition.per100.carbs,
    servingGrams: round(nutrition.effectiveWeightG / nutrition.servings, 1),
    servingLabel: `1 порция · ${round(nutrition.effectiveWeightG / nutrition.servings, 1)} г`,
    unit: 'g',
    isCustom: true,
    cachedAt: new Date().toISOString(),
  }
}

export function emptyRecipe(id: string): Recipe {
  const now = new Date().toISOString()
  return {
    id,
    name: '',
    notes: '',
    servings: 1,
    rawWeightG: 0,
    cookedWeightG: null,
    ingredients: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function recipeComplete(recipe: Recipe): boolean {
  return Boolean(recipe.name.trim() && recipe.ingredients.length > 0 && recipe.ingredients.some((item) => item.grams > 0))
}
