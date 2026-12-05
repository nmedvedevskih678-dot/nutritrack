export const WEEKDAYS_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

export function dateKey(value: Date = new Date()): string {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function startOfWeek(key: string, firstDayOfWeek: 0 | 1 = 1): string {
  const date = parseDateKey(key)
  const diff = (date.getDay() - firstDayOfWeek + 7) % 7
  date.setDate(date.getDate() - diff)
  return dateKey(date)
}

export function weekDays(key: string, firstDayOfWeek: 0 | 1 = 1): string[] {
  const start = startOfWeek(key, firstDayOfWeek)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function weekdayLabels(firstDayOfWeek: 0 | 1 = 1): string[] {
  const mondayFirst = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
  return firstDayOfWeek === 0 ? [mondayFirst[6], ...mondayFirst.slice(0, 6)] : mondayFirst
}

export function formatLongDate(key: string): string {
  const date = parseDateKey(key)
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  }).format(date)
  return formatted.replace(' г.', '')
}

export function formatShortDate(key: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(parseDateKey(key)).replace(' г.', '')
}

export function isToday(key: string): boolean {
  return key === dateKey()
}

export function relativeDayLabel(key: string): string {
  const today = dateKey()
  if (key === today) return 'Сегодня'
  if (key === addDays(today, -1)) return 'Вчера'
  if (key === addDays(today, 1)) return 'Завтра'
  return formatLongDate(key)
}

export function weekdayIndex(key: string): number {
  const day = parseDateKey(key).getDay()
  return day === 0 ? 6 : day - 1
}
