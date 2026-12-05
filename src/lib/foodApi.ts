import type { Food } from './types'
import { cacheFoods } from './db'

const OFF_BASE = 'https://world.openfoodfacts.org'
const FIELDS = [
  'code',
  'product_name',
  'product_name_ru',
  'generic_name',
  'generic_name_ru',
  'brands',
  'nutriments',
  'serving_quantity',
  'serving_size',
  'quantity',
].join(',')

interface OffProduct {
  code?: string
  product_name?: string
  product_name_ru?: string
  generic_name?: string
  generic_name_ru?: string
  brands?: string | string[]
  serving_quantity?: number | string
  nutriments?: Record<string, number | string | undefined>
}

interface OffSearchResponse {
  products?: OffProduct[]
}

interface OffSearchHitsResponse {
  hits?: OffProduct[]
}

interface OffProductResponse {
  status?: number
  product?: OffProduct
}

function toNumber(value: number | string | undefined): number {
  if (value === undefined || value === null || value === '') return 0
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : 0
}

function pickName(product: OffProduct): string {
  return (
    product.product_name_ru?.trim() ||
    product.product_name?.trim() ||
    product.generic_name_ru?.trim() ||
    product.generic_name?.trim() ||
    ''
  )
}

function nutriment(product: OffProduct, key: string): number {
  return toNumber(product.nutriments?.[key])
}

export function normalizeOffProduct(product: OffProduct): Food | null {
  const name = pickName(product)
  if (!name) return null

  const serving = toNumber(product.serving_quantity)
  let kcal = nutriment(product, 'energy-kcal_100g')
  if (!kcal && nutriment(product, 'energy-kj_100g')) {
    kcal = nutriment(product, 'energy-kj_100g') / 4.184
  }
  if (!kcal && nutriment(product, 'energy_100g')) {
    kcal = nutriment(product, 'energy_100g') / 4.184
  }
  if (!kcal && serving > 0) {
    const servingKcal =
      nutriment(product, 'energy-kcal_serving') ||
      nutriment(product, 'energy-kj_serving') / 4.184
    if (servingKcal) kcal = (servingKcal / serving) * 100
  }
  if (!kcal || kcal <= 0 || kcal > 950) return null

  const protein = nutriment(product, 'proteins_100g')
  const fat = nutriment(product, 'fat_100g')
  const carbs = nutriment(product, 'carbohydrates_100g')
  const code = product.code?.trim() || ''
  const id = code ? `off-${code}` : `off-${name.toLocaleLowerCase('ru-RU').replace(/\s+/g, '-').slice(0, 60)}`
  const brands = Array.isArray(product.brands) ? product.brands.join(', ') : product.brands

  return {
    id,
    name,
    brand: brands?.split(',')[0]?.trim() || undefined,
    barcode: code || undefined,
    source: 'off',
    sourceId: code || undefined,
    kcal100: Math.round(kcal * 10) / 10,
    protein100: Math.round(protein * 10) / 10,
    fat100: Math.round(fat * 10) / 10,
    carbs100: Math.round(carbs * 10) / 10,
    servingGrams: serving > 0 ? serving : undefined,
    isCustom: false,
    cachedAt: new Date().toISOString(),
  }
}

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 12_000)
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (response.status === 429) {
      throw new Error('Open Food Facts временно ограничил запросы. Попробуйте через минуту.')
    }
    if (!response.ok) {
      throw new Error(`Open Food Facts ответил ${response.status}`)
    }
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

export async function searchOpenFoodFacts(query: string, signal?: AbortSignal): Promise<Food[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  let products: OffProduct[] = []
  try {
    const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(trimmed)}&page_size=24`
    const data = await requestJson<OffSearchHitsResponse>(url, signal)
    products = data.hits ?? []
  } catch (error) {
    if (signal?.aborted) throw error
    products = []
  }

  if (!products.length) {
    const url = `${OFF_BASE}/cgi/search.pl?search_terms=${encodeURIComponent(trimmed)}&search_simple=1&action=process&json=1&page_size=24&fields=${encodeURIComponent(FIELDS)}&lc=ru`
    const data = await requestJson<OffSearchResponse>(url, signal)
    products = data.products ?? []
  }

  const seen = new Set<string>()
  const foods: Food[] = []
  for (const product of products) {
    const food = normalizeOffProduct(product)
    if (!food) continue
    const key = food.barcode || food.name.toLocaleLowerCase('ru-RU')
    if (seen.has(key)) continue
    seen.add(key)
    foods.push(food)
  }
  await cacheFoods(foods)
  return foods
}

export async function lookupBarcode(barcode: string, signal?: AbortSignal): Promise<Food | null> {
  const code = barcode.replace(/\D/g, '')
  if (code.length < 6) return null
  const url = `${OFF_BASE}/api/v2/product/${code}.json?fields=${encodeURIComponent(FIELDS)}`
  const data = await requestJson<OffProductResponse>(url, signal)
  if (!data.product) return null
  const food = normalizeOffProduct({ ...data.product, code: data.product.code || code })
  if (food) await cacheFoods([food])
  return food
}
