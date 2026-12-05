import { describe, expect, it } from 'vitest'
import { csvFileName, entriesToCsv } from './csv'
import type { Entry } from './types'

const entry: Entry = {
  id: 'e1',
  date: '2026-01-01',
  meal: 'breakfast',
  time: '08:30',
  foodName: 'Суп; "домашний"',
  grams: 250,
  kcal100: 50,
  protein100: 2,
  fat100: 1,
  carbs100: 6,
  kcal: 125,
  protein: 5,
  fat: 2.5,
  carbs: 15,
  createdAt: '2026-01-01T08:30:00.000Z',
}

describe('csv export', () => {
  it('adds a BOM, header and escapes separators and quotes', () => {
    const csv = entriesToCsv([entry])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Дата;Время;Приём;Продукт')
    expect(csv).toContain('Количество;Ед.;Ккал')
    expect(csv).toContain('"Суп; ""домашний"""')
    expect(csv).toContain('08:30;Завтрак')
    expect(csv).toContain('250;г;125')
  })

  it('exports drinks in millilitres', () => {
    const csv = entriesToCsv([{ ...entry, id: 'drink', foodName: 'Кола', unit: 'ml', grams: 330, kcal: 138.6 }])
    expect(csv).toContain('Кола;330;мл;138,6')
  })

  it('builds readable file names', () => {
    expect(csvFileName('2026-01-01', '2026-01-01')).toBe('nutritrack-2026-01-01.csv')
    expect(csvFileName('2026-01-01', '2026-01-07')).toBe('nutritrack-2026-01-01_2026-01-07.csv')
  })
})
