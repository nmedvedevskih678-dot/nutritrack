import type { Unit } from './types'
import { formatNumber } from './format'

export function unitShort(unit?: Unit): string {
  if (unit === 'ml') return 'мл'
  if (unit === 'piece') return 'шт'
  return 'г'
}

export function per100Label(unit?: Unit): string {
  return unit === 'ml' ? '100 мл' : '100 г'
}

export function amountLabel(value: number, unit?: Unit, decimals = 0): string {
  return `${formatNumber(value, decimals)} ${unitShort(unit)}`
}
