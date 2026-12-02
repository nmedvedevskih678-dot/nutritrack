import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db } from '../lib/db'
import { dateKey, isToday, parseDateKey } from '../lib/date'
import { formatNumber } from '../lib/format'

interface MonthOverviewProps {
  date: string
  target: number
  onSelectDate: (date: string) => void
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function monthStartOf(key: string): Date {
  const d = parseDateKey(key)
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function monthTitle(month: Date): string {
  const label = month.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export default function MonthOverview({ date, target, onSelectDate }: MonthOverviewProps) {
  const [month, setMonth] = useState<Date>(() => monthStartOf(date))

  useEffect(() => {
    setMonth(monthStartOf(date))
  }, [date])

  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const startKey = dateKey(month)
  const endKey = dateKey(new Date(year, monthIndex, daysInMonth))

  const monthEntries = useLiveQuery(
    () => db.entries.where('date').between(startKey, endKey, true, true).toArray(),
    [startKey, endKey],
  )

  const byDay = useMemo(() => {
    const map = new Map<string, number>()
    for (const entry of monthEntries ?? []) {
      map.set(entry.date, (map.get(entry.date) ?? 0) + entry.kcal)
    }
    return map
  }, [monthEntries])

  const kcalValues = [...byDay.values()]
  const maxKcal = kcalValues.length ? Math.max(...kcalValues) : 0
  const chartMax = Math.max(target, maxKcal, 1)
  const totalMonth = kcalValues.reduce((sum, value) => sum + value, 0)
  const daysWithData = kcalValues.length
  const avg = daysWithData ? Math.round(totalMonth / daysWithData) : 0
  const underLimit = target * 0.95
  const overLimit = target * 1.05
  const overDays = kcalValues.filter((value) => value > overLimit).length

  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const cells: Array<number | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const chartWidth = daysInMonth * 12
  const chartHeight = 90
  const barBottom = 78
  const barMaxHeight = 64
  const limitY = barBottom - (target / chartMax) * barMaxHeight

  return (
    <section className="month-overview">
      <div className="month-head">
        <div>
          <p className="eyebrow">Календарь</p>
          <h2 className="month-title">{monthTitle(month)}</h2>
        </div>
        <div className="month-nav">
          <button
            type="button"
            className="icon-button"
            onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
            aria-label="Предыдущий месяц"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
            aria-label="Следующий месяц"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="month-legend">
        <span>Лимит <b>{formatNumber(target, 0)} ккал</b></span>
        <span>Среднее <b>{formatNumber(avg, 0)} ккал</b></span>
        <span>Перебор <b>{overDays} дн.</b></span>
      </div>

      <div className="month-status-legend" aria-label="Статусы дней">
        <span><i className="status-dot status-dot--good" /> Добор ±5%</span>
        <span><i className="status-dot status-dot--under" /> Недобор</span>
        <span><i className="status-dot status-dot--over" /> Перебор</span>
      </div>

      <div className="month-chart">
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none" role="img" aria-label="Калории по дням месяца и лимит">
          <line className="month-chart-limit" x1={0} x2={chartWidth} y1={limitY} y2={limitY} />
          {Array.from({ length: daysInMonth }, (_, i) => {
            const key = dateKey(new Date(year, monthIndex, i + 1))
            const value = byDay.get(key) ?? 0
            const height = (value / chartMax) * barMaxHeight
            const className =
              value === 0
                ? 'month-chart-bar is-empty'
                : value > overLimit
                  ? 'month-chart-bar is-over'
                  : 'month-chart-bar'
            return (
              <rect
                key={key}
                className={className}
                x={i * 12 + 2}
                y={barBottom - height}
                width={8}
                height={Math.max(height, value > 0 ? 2 : 1)}
                rx={2}
              />
            )
          })}
        </svg>
      </div>

      <div className="month-grid-head">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>

      <div className="month-grid" key={`${year}-${monthIndex}`}>
        {cells.map((day, index) => {
          if (day === null) {
            return <span className="month-day is-empty" key={`empty-${index}`} />
          }
          const key = dateKey(new Date(year, monthIndex, day))
          const value = byDay.get(key)
          const classes = ['month-day']
          if (key === date) classes.push('is-selected')
          if (isToday(key)) classes.push('is-today')
          if (value === undefined) {
            classes.push('is-blank')
          } else if (value < underLimit) {
            classes.push('is-under')
          } else if (value > overLimit) {
            classes.push('is-over')
          } else {
            classes.push('is-on')
          }
          return (
            <button
              type="button"
              key={key}
              className={classes.join(' ')}
              onClick={() => onSelectDate(key)}
              aria-label={`${day} — ${value === undefined ? 'нет данных' : `${formatNumber(value, 0)} килокалорий`}`}
            >
              <span className="month-day-num">{day}</span>
              <span className="month-day-kcal">{value === undefined ? '—' : formatNumber(value, 0)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
