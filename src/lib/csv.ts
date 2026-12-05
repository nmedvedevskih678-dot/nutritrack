import type { Entry } from './types'
import { MEAL_LABELS } from './nutrition'
import { formatNumber } from './format'
import { unitShort } from './units'

function escapeCell(value: string): string {
  if (/[;"\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function entriesToCsv(entries: Entry[]): string {
  const header = ['Дата', 'Время', 'Приём', 'Продукт', 'Количество', 'Ед.', 'Ккал', 'Белки, г', 'Жиры, г', 'Углеводы, г']
  const rows = [...entries]
    .sort((a, b) => (a.date + (a.time ?? a.createdAt.slice(11, 16))).localeCompare(b.date + (b.time ?? b.createdAt.slice(11, 16))))
    .map((entry) => [
      entry.date,
      entry.time ?? entry.createdAt.slice(11, 16),
      MEAL_LABELS[entry.meal],
      entry.foodName,
      formatNumber(entry.grams, 1),
      unitShort(entry.unit),
      formatNumber(entry.kcal, 1),
      formatNumber(entry.protein, 1),
      formatNumber(entry.fat, 1),
      formatNumber(entry.carbs, 1),
    ])
  const lines = [header, ...rows].map((row) => row.map((cell) => escapeCell(String(cell))).join(';'))
  return `\uFEFF${lines.join('\r\n')}`
}

export function csvFileName(start: string, end: string): string {
  return start === end ? `nutritrack-${start}.csv` : `nutritrack-${start}_${end}.csv`
}
