import type { FoodUnit } from './types'

const DRINK_CATEGORIES = new Set([
  'напитки',
  'кофе',
  'чай',
  'соки',
  'вода',
  'алкоголь',
  'коктейли',
])

const DRINK_NAME =
  /(напиток|вода|сок|морс|компот|квас|кола|спрайт|фанта|лимонад|тоник|энергетик|чай|кофе|капучино|латте|эспрессо|раф|флэт|молоко|кефир|айран|кумыс|ряженка|простокваша|варенец|смузи|коктейль|фраппе|глинтвейн|пиво|сидр|шампанское|виски|водка|коньяк|джин|текила|ликёр|ликер|настойка|бальзам|эль|лагер|портвейн|вермут|саке)/i

const DRY_NAME =
  /(сгущ|сух|порош|зерн|молот|растворим|сублим|листов|пакет|заварк|гранул|концентрат|экстракт|специ|приправ)/i

const NON_DRINK =
  /(виноград|мороженое|йогурт|творог|сыр|сметана|масло|соус|сироп|варенье|джем|шоколад|печень|конфет|торт|пирож|хлеб|булоч|крупа|мука|какао-порошок)/i

export function inferFoodUnit(name: string, category?: string): FoodUnit {
  const normalizedCategory = category?.trim().toLocaleLowerCase('ru-RU') ?? ''
  if (DRINK_CATEGORIES.has(normalizedCategory)) return 'ml'
  if (DRY_NAME.test(name) || NON_DRINK.test(name)) return 'g'
  if (DRINK_NAME.test(name)) return 'ml'
  return 'g'
}

export function unitLabel(unit: FoodUnit | undefined): string {
  if (unit === 'ml') return 'мл'
  if (unit === 'piece') return 'шт'
  return 'г'
}

export function amountLabel(unit: FoodUnit | undefined): string {
  return unit === 'piece' ? 'Количество, шт' : `Порция, ${unitLabel(unit)}`
}

export function per100Label(unit: FoodUnit | undefined): string {
  return unit === 'ml' ? 'На 100 мл' : 'На 100 г'
}

export function normalizeUnit(unit: FoodUnit | undefined, name: string, category?: string): FoodUnit {
  return unit ?? inferFoodUnit(name, category)
}

export function inferPieceGrams(name: string, servingGrams?: number): number | undefined {
  if (!servingGrams || servingGrams <= 0) return undefined
  if (/(яйц|яйцо|яйца)/i.test(name)) return servingGrams
  if (/(хлеб|лаваш|батон|ломтик|тост)/i.test(name) && servingGrams <= 100) return servingGrams
  return undefined
}

export function displayQuantity(grams: number, unit: FoodUnit | undefined, pieceGrams?: number): number {
  if (unit === 'piece' && pieceGrams && pieceGrams > 0) return Math.round((grams / pieceGrams) * 100) / 100
  return Math.round(grams * 100) / 100
}

export function quantityToGrams(quantity: number, unit: FoodUnit | undefined, pieceGrams?: number): number {
  if (unit === 'piece' && pieceGrams && pieceGrams > 0) return quantity * pieceGrams
  return quantity
}
