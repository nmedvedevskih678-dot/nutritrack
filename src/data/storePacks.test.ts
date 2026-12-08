import { describe, expect, it } from 'vitest'
import { ALL_PACK_FOODS, PACKS, STORE_PACKS } from './storePacks'

describe('store packs', () => {
  it('keeps a full core assortment in every grocery store', () => {
    for (const store of ['perekrestok', 'lavka', 'samokat', 'dixy'] as const) {
      expect(PACKS[store].length, store).toBeGreaterThanOrEqual(300)
    }
    expect(PACKS.vkusno.length).toBeGreaterThan(100)
  })

  it('has unique food ids', () => {
    const ids = ALL_PACK_FOODS.map((food) => food.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('describes every store', () => {
    expect(STORE_PACKS.map((store) => store.id).sort()).toEqual(
      Object.keys(PACKS).sort(),
    )
  })
})
