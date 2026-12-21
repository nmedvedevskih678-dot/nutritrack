import { describe, expect, it } from 'vitest'
import { entriesToCsv } from './csv'
import type { Entry } from './types'

describe('CSV export', () => {
  it('escapes spreadsheet formulas and quotes delimiters', () => {
    const entry: Entry = {
      id: '1', date: '2026-01-01', meal: 'lunch', foodName: '=SUM(1;2)',
      grams: 100, kcal100: 100, protein100: 2, fat100: 1, carbs100: 20,
      kcal: 100, protein: 2, fat: 1, carbs: 20, createdAt: 'now',
    }
    expect(entriesToCsv([entry])).toContain('"\'=SUM(1;2)"')
    expect(entriesToCsv([{ ...entry, foodName: '  @SUM(1)' }])).toContain("'  @SUM(1)")
  })
})
