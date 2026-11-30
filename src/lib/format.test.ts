import { describe, expect, it } from 'vitest'
import { formatNumber, parseDecimal, pluralRu, round } from './format'

describe('format helpers', () => {
  it('rounds with decimal precision', () => {
    expect(round(1.2345, 2)).toBe(1.23)
    expect(round(1.2355, 2)).toBe(1.24)
  })

  it('parses Russian and English decimal input', () => {
    expect(parseDecimal('1 234,56 ₽')).toBe(1234.56)
    expect(parseDecimal('2.5')).toBe(2.5)
    expect(parseDecimal('150 г')).toBe(150)
    expect(Number.isNaN(parseDecimal(''))).toBe(true)
  })

  it('formats numbers for Russian locale', () => {
    expect(formatNumber(2630, 0)).toMatch(/^2[\s\u00a0]630$/)
    expect(formatNumber(12.4, 1)).toBe('12,4')
    expect(formatNumber(12, 1)).toBe('12')
  })

  it('declines Russian plural forms', () => {
    expect(pluralRu(1, 'грамм', 'грамма', 'граммов')).toBe('грамм')
    expect(pluralRu(3, 'грамм', 'грамма', 'граммов')).toBe('грамма')
    expect(pluralRu(12, 'грамм', 'грамма', 'граммов')).toBe('граммов')
  })
})
