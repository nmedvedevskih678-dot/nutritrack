import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import type { Food } from '../lib/types'

export function useQuickFoods(limit = 8): Food[] {
  return useLiveQuery(
    async () => {
      const prefs = await db.foodPrefs.orderBy('lastUsedAt').reverse().toArray()
      const ids = [
        ...prefs.filter((pref) => pref.favorite).map((pref) => pref.id),
        ...prefs.map((pref) => pref.id),
      ]
      const unique = [...new Set(ids)].slice(0, limit)
      const foods = await Promise.all(unique.map((id) => db.foods.get(id)))
      return foods.filter((food): food is Food => food !== undefined && food.source !== 'recipe')
    },
    [limit],
    [],
  )
}
