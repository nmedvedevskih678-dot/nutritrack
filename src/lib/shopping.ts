import { createId, db } from './db'
import type { Recipe, ShoppingItem } from './types'

export interface ShoppingDraft {
  name: string
  quantity: number
  unit: ShoppingItem['unit']
  source?: string
}

function keyFor(name: string, unit: ShoppingItem['unit']): string {
  return `${name.trim().toLocaleLowerCase('ru-RU')}|${unit}`
}

export function recipeShoppingDrafts(recipe: Recipe, portions = 1): ShoppingDraft[] {
  return recipe.ingredients.map((ingredient) => ({
    name: ingredient.foodName,
    quantity: ingredient.grams * portions,
    unit: ingredient.unit ?? 'g',
    source: recipe.name,
  }))
}

export async function addShoppingDrafts(drafts: ShoppingDraft[]): Promise<number> {
  if (!drafts.length) return 0
  const existing = await db.shopping.toArray()
  const byKey = new Map(existing.map((item) => [keyFor(item.name, item.unit), item]))

  for (const draft of drafts) {
    const key = keyFor(draft.name, draft.unit)
    const previous = byKey.get(key)
    if (previous) {
      previous.quantity += draft.quantity
      previous.checked = false
      continue
    }
    const item: ShoppingItem = {
      id: createId(),
      name: draft.name.trim(),
      quantity: draft.quantity,
      unit: draft.unit,
      checked: false,
      source: draft.source,
      createdAt: new Date().toISOString(),
    }
    byKey.set(key, item)
  }

  await db.shopping.bulkPut([...byKey.values()])
  return drafts.length
}

export async function addRecipeToShopping(recipe: Recipe, portions = 1): Promise<number> {
  return addShoppingDrafts(recipeShoppingDrafts(recipe, portions))
}

export function shoppingListText(items: ShoppingItem[]): string {
  return items
    .filter((item) => !item.checked)
    .map((item) => `• ${item.name} — ${Math.round(item.quantity)} ${item.unit === 'ml' ? 'мл' : item.unit === 'piece' ? 'шт' : 'г'}`)
    .join('\n')
}
