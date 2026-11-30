import { describe, expect, it } from 'vitest'
import {
  addDays,
  dateKey,
  formatLongDate,
  parseDateKey,
  startOfWeek,
  weekDays,
  weekdayIndex,
} from './date'

describe('date helpers', () => {
  it('formats local date keys without UTC shifts', () => {
    expect(dateKey(new Date(2026, 10, 30, 23, 55))).toBe('2026-11-30')
    expect(parseDateKey('2026-11-30').getDate()).toBe(30)
  })

  it('adds days across month boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('starts weeks on Monday', () => {
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30')
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30')
    expect(weekDays('2026-12-02')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
  })

  it('maps weekdays to Monday-first indexes', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0)
    expect(weekdayIndex('2026-12-06')).toBe(6)
  })

  it('formats a long Russian date', () => {
    const value = formatLongDate('2026-11-30')
    expect(value).toContain('30')
    expect(value.toLowerCase()).toContain('нояб')
  })
})
