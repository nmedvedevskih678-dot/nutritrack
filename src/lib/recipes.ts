import { round } from './format'
import type { Food, Recipe, RecipeIngredient, Totals } from './types'

export function ingredientTotals(ingredient: RecipeIngredient): Totals {
  const factor = Math.max(0, ingredient.grams) / 100
  return {
    kcal: round(ingredient.kcal100 * factor, 1),
    protein: round(ingredient.protein100 * factor, 1),
    fat: round(ingredient.fat100 * factor, 1),
    carbs: round(ingredient.carbs100 * factor, 1),
    fiber: round((ingredient.fiber100 ?? 0) * factor, 1),
    sugar: round((ingredient.sugar100 ?? 0) * factor, 1),
    sodium: round((ingredient.sodium100 ?? 0) * factor, 1),
  }
}

export function recipeTotals(recipe: Pick<Recipe, 'ingredients'>): Totals {
  return recipe.ingredients.reduce<Totals>(
    (totals, ingredient) => {
      const item = ingredientTotals(ingredient)
      return {
        kcal: round(totals.kcal + item.kcal, 1),
        protein: round(totals.protein + item.protein, 1),
        fat: round(totals.fat + item.fat, 1),
        carbs: round(totals.carbs + item.carbs, 1),
        fiber: round(totals.fiber + item.fiber, 1),
        sugar: round(totals.sugar + item.sugar, 1),
        sodium: round(totals.sodium + item.sodium, 1),
      }
    },
    { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, sugar: 0, sodium: 0 },
  )
}

export function recipePer100(recipe: Pick<Recipe, 'ingredients' | 'cookedGrams'>): Totals {
  const totals = recipeTotals(recipe)
  const factor = recipe.cookedGrams > 0 ? 100 / recipe.cookedGrams : 0
  return {
    kcal: round(totals.kcal * factor, 1),
    protein: round(totals.protein * factor, 1),
    fat: round(totals.fat * factor, 1),
    carbs: round(totals.carbs * factor, 1),
    fiber: round(totals.fiber * factor, 1),
    sugar: round(totals.sugar * factor, 1),
    sodium: round(totals.sodium * factor, 1),
  }
}

export function recipePerServing(recipe: Pick<Recipe, 'ingredients' | 'cookedGrams' | 'servingGrams'>): Totals {
  const totals = recipeTotals(recipe)
  const factor = recipe.cookedGrams > 0 ? recipe.servingGrams / recipe.cookedGrams : 0
  return {
    kcal: round(totals.kcal * factor, 1),
    protein: round(totals.protein * factor, 1),
    fat: round(totals.fat * factor, 1),
    carbs: round(totals.carbs * factor, 1),
    fiber: round(totals.fiber * factor, 1),
    sugar: round(totals.sugar * factor, 1),
    sodium: round(totals.sodium * factor, 1),
  }
}

export function recipeToFood(recipe: Recipe): Food {
  const per100 = recipePer100(recipe)
  return {
    id: `recipe-${recipe.id}`,
    name: recipe.name,
    brand: 'Моё блюдо',
    source: 'custom',
    kcal100: per100.kcal,
    protein100: per100.protein,
    fat100: per100.fat,
    carbs100: per100.carbs,
    fiber100: per100.fiber,
    sugar100: per100.sugar,
    sodium100: per100.sodium,
    servingGrams: recipe.servingGrams,
    servingLabel: 'порция',
    unit: 'g',
    isCustom: false,
    cachedAt: new Date().toISOString(),
    recipeId: recipe.id,
  }
}
