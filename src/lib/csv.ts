import type { Entry, Meal } from './types'
import { displayQuantity, unitLabel } from './units'

const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
}

function cell(value: string | number): string {
  const raw = String(value)
  let start = 0
  while (start < raw.length && (raw.charCodeAt(start) < 32 || /\s/.test(raw[start]))) start++
  const dangerous = /^[=+@-]/.test(raw.slice(start)) || /^[\t\r\n]/.test(raw)
  const text = typeof value === 'string' && dangerous
    ? `'${raw}`
    : raw
  return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function entriesToCsv(entries: Entry[]): string {
  const header = [
    'Дата',
    'Время',
    'Приём',
    'Продукт',
    'Количество',
    'Ед.',
    'Ккал',
    'Белки, г',
    'Жиры, г',
    'Углеводы, г',
  ]
  const rows = [...entries]
    .sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`))
    .map((entry) => [
      entry.date,
      entry.time ?? '',
      MEAL_LABEL[entry.meal],
      entry.foodName,
      displayQuantity(entry.grams, entry.unit, entry.pieceGrams),
      unitLabel(entry.unit),
      Math.round(entry.kcal),
      Math.round(entry.protein * 10) / 10,
      Math.round(entry.fat * 10) / 10,
      Math.round(entry.carbs * 10) / 10,
    ])
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}`
}

export function csvFileName(start?: string, end?: string): string {
  if (start && end && start !== end) return `nutritrack-${start}_${end}.csv`
  return `nutritrack-${start ?? end ?? 'export'}.csv`
}
