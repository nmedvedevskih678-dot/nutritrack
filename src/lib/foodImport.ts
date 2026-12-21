import { createId, db } from './db'
import type { Food } from './types'

const CUSTOM_PREFIX = 'import-'

type ImportedRow = Record<string, string>

const HEADER_ALIASES: Record<string, string> = {
  name: 'name',
  название: 'name',
  продукт: 'name',
  brand: 'brand',
  бренд: 'brand',
  barcode: 'barcode',
  штрихкод: 'barcode',
  category: 'category',
  категория: 'category',
  kcal: 'kcal100',
  kcal100: 'kcal100',
  ккал: 'kcal100',
  калории: 'kcal100',
  калорийность: 'kcal100',
  protein: 'protein100',
  protein100: 'protein100',
  белки: 'protein100',
  fat: 'fat100',
  fat100: 'fat100',
  жиры: 'fat100',
  carbs: 'carbs100',
  carbs100: 'carbs100',
  углеводы: 'carbs100',
  fiber: 'fiber100',
  fiber100: 'fiber100',
  клетчатка: 'fiber100',
  sugar: 'sugar100',
  sugar100: 'sugar100',
  сахар: 'sugar100',
  sodium: 'sodium100',
  sodium100: 'sodium100',
  натрий: 'sodium100',
  serving: 'servingGrams',
  servinggrams: 'servingGrams',
  порция: 'servingGrams',
  servinglabel: 'servingLabel',
  порцияподпись: 'servingLabel',
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('ru-RU')
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (char === delimiter && !quoted) {
      cells.push(current)
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells
}

function parseCsv(text: string): ImportedRow[] {
  const clean = text.replace(/^\uFEFF/, '')
  const lines = clean.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) return []
  const delimiter = lines[0].includes(';') ? ';' : ','
  const headers = splitCsvLine(lines[0], delimiter).map((header) => {
    const normalized = normalizeHeader(header)
    return HEADER_ALIASES[normalized] ?? normalized
  })
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line, delimiter)
    const row: ImportedRow = {}
    headers.forEach((header, index) => {
      if (header) row[header] = (cells[index] ?? '').trim()
    })
    return row
  })
}

function parseJson(text: string): ImportedRow[] {
  const parsed = JSON.parse(text) as unknown
  const source = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { foods?: unknown }).foods)
      ? (parsed as { foods: unknown[] }).foods
      : []
  return source
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const row: ImportedRow = {}
      for (const [key, value] of Object.entries(item)) {
        if (value === null || value === undefined) continue
        const normalized = normalizeHeader(key)
        row[HEADER_ALIASES[normalized] ?? normalized] = String(value)
      }
      return row
    })
}

function numberFrom(row: ImportedRow, key: string): number | undefined {
  const raw = row[key]
  if (!raw) return undefined
  const value = Number(raw.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(value) ? value : undefined
}

function toFood(row: ImportedRow): Food | null {
  const name = (row.name ?? '').trim()
  const kcal = numberFrom(row, 'kcal100')
  if (!name || kcal === undefined || kcal < 0 || kcal > 950) return null
  const barcode = (row.barcode ?? '').replace(/\D/g, '')
  const protein = numberFrom(row, 'protein100') ?? 0
  const fat = numberFrom(row, 'fat100') ?? 0
  const carbs = numberFrom(row, 'carbs100') ?? 0
  return {
    id: `${CUSTOM_PREFIX}${barcode || createId()}`,
    name,
    brand: row.brand?.trim() || undefined,
    barcode: barcode || undefined,
    source: 'custom',
    kcal100: Math.round(kcal * 10) / 10,
    protein100: Math.round(Math.max(0, protein) * 10) / 10,
    fat100: Math.round(Math.max(0, fat) * 10) / 10,
    carbs100: Math.round(Math.max(0, carbs) * 10) / 10,
    fiber100: numberFrom(row, 'fiber100'),
    sugar100: numberFrom(row, 'sugar100'),
    sodium100: numberFrom(row, 'sodium100'),
    servingGrams: numberFrom(row, 'servingGrams'),
    servingLabel: row.servingLabel?.trim() || undefined,
    category: row.category?.trim() || 'Импорт',
    isCustom: true,
    cachedAt: new Date().toISOString(),
  }
}

export interface ImportResult {
  added: number
  updated: number
  skipped: number
}

export async function importFoodsFile(file: File): Promise<ImportResult> {
  const text = await file.text()
  const trimmed = text.trim()
  if (!trimmed) return { added: 0, updated: 0, skipped: 0 }
  const rows = trimmed.startsWith('{') || trimmed.startsWith('[') ? parseJson(trimmed) : parseCsv(trimmed)
  const foods = rows.map(toFood).filter((food): food is Food => food !== null)
  const all = await db.foods.toArray()
  const byBarcode = new Map(all.filter((food) => food.barcode).map((food) => [food.barcode, food]))
  const byName = new Map(
    all.map((food) => [`${food.name.toLocaleLowerCase('ru-RU')}|${(food.brand ?? '').toLocaleLowerCase('ru-RU')}`, food]),
  )
  let added = 0
  let updated = 0
  let skipped = rows.length - foods.length
  for (const food of foods) {
    const nameKey = `${food.name.toLocaleLowerCase('ru-RU')}|${(food.brand ?? '').toLocaleLowerCase('ru-RU')}`
    const existing =
      (food.barcode ? byBarcode.get(food.barcode) : undefined) ??
      byName.get(nameKey)
    if (existing) {
      if (!existing.isCustom) {
        skipped += 1
        continue
      }
      const updatedFood = {
        ...food,
        id: existing.id,
        isFavorite: existing.isFavorite,
        lastUsedAt: existing.lastUsedAt,
        usageCount: existing.usageCount,
      }
      await db.foods.put(updatedFood)
      if (food.barcode) byBarcode.set(food.barcode, updatedFood)
      byName.set(nameKey, updatedFood)
      updated += 1
    } else {
      await db.foods.put(food)
      if (food.barcode) byBarcode.set(food.barcode, food)
      byName.set(nameKey, food)
      added += 1
    }
  }
  return { added, updated, skipped }
}

export function foodImportTemplate(): string {
  return [
    'name;brand;barcode;category;kcal100;protein100;fat100;carbs100;fiber100;sugar100;sodium100;servingGrams;servingLabel',
    'Овсянка;Моя марка;;Завтрак;370;13;7;60;10;1;5;60;порция',
    'Куриная грудка;;;Мясо;165;31;3.6;0;0;0;70;100;',
  ].join('\n')
}
