export function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function formatNumber(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0
  const rounded = round(safe, decimals)
  if (Math.abs(rounded - Math.round(rounded)) < 0.0001) {
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(rounded)
  }
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 1,
    maximumFractionDigits: decimals,
  }).format(rounded)
}

export function formatKcal(value: number): string {
  return `${formatNumber(value, 0)} ккал`
}

export function formatGrams(value: number): string {
  return `${formatNumber(value, 1)} г`
}

export function formatMacro(value: number): string {
  return `${formatNumber(value, 1)} г`
}

export function parseDecimal(raw: string): number {
  if (!raw) return Number.NaN
  const normalized = raw
    .replace(/\s/g, '')
    .replace(/[^\d.,-]/g, '')
    .replace(',', '.')
  const value = Number(normalized)
  return Number.isFinite(value) ? value : Number.NaN
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function pluralRu(value: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(value)) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last === 1) return one
  if (last >= 2 && last <= 4) return few
  return many
}
