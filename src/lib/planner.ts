import { recipeNutrition } from './recipes'
import type { PlanEntry, PlanTemplateItem, Recipe } from './types'

export interface ShoppingItem {
  key: string
  name: string
  grams: number
}

function normalizeName(value: string): string {
  return value.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()
}

export function buildShoppingList(plans: PlanEntry[], recipes: Recipe[]): ShoppingItem[] {
  const byRecipe = new Map(recipes.map((recipe) => [recipe.id, recipe]))
  const items = new Map<string, ShoppingItem>()

  const add = (name: string, grams: number) => {
    const key = normalizeName(name)
    if (!key || grams <= 0) return
    const existing = items.get(key)
    if (existing) existing.grams += grams
    else items.set(key, { key, name, grams })
  }

  for (const plan of plans) {
    const recipe = plan.recipeId ? byRecipe.get(plan.recipeId) : undefined
    if (recipe) {
      const nutrition = recipeNutrition(recipe)
      const factor = nutrition.effectiveWeightG > 0 ? plan.grams / nutrition.effectiveWeightG : 1
      for (const ingredient of recipe.ingredients) {
        add(ingredient.foodName, ingredient.grams * factor)
      }
    } else {
      add(plan.foodName, plan.grams)
    }
  }

  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

export function plansToTemplateItems(plans: PlanEntry[]): PlanTemplateItem[] {
  return plans.map((plan) => ({
    meal: plan.meal,
    time: plan.time,
    foodId: plan.foodId,
    foodName: plan.foodName,
    grams: plan.grams,
    kcal100: plan.kcal100,
    protein100: plan.protein100,
    fat100: plan.fat100,
    carbs100: plan.carbs100,
    recipeId: plan.recipeId,
    quantity: plan.quantity,
    unit: plan.unit,
    unitLabel: plan.unitLabel,
  }))
}
