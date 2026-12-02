import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, dateKey, formatLongDate, isToday, relativeDayLabel } from '../lib/date'

interface DateNavProps {
  date: string
  onChange: (date: string) => void
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function parseKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

function monthTitle(date: Date): string {
  const label = date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export default function DateNav({ date, onChange }: DateNavProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => {
    const current = parseKey(date)
    return new Date(current.getFullYear(), current.getMonth(), 1)
  })
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const current = parseKey(date)
    setView(new Date(current.getFullYear(), current.getMonth(), 1))
  }, [date])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const year = view.getFullYear()
  const month = view.getMonth()
  const firstDay = new Date(year, month, 1)
  const leading = (firstDay.getDay() + 6) % 7
  const daysCount = new Date(year, month + 1, 0).getDate()
  const cells: Array<number | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysCount }, (_, index) => index + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const selectDay = (day: number) => {
    onChange(dateKey(new Date(year, month, day)))
    setOpen(false)
  }

  return (
    <div className="date-nav" ref={rootRef}>
      <button
        type="button"
        className="icon-button"
        onClick={() => onChange(addDays(date, -1))}
        aria-label="Предыдущий день"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="date-nav-center">
        <button
          type="button"
          className="date-nav-trigger"
          onClick={() => setOpen((value) => !value)}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <span className="date-nav-relative">{relativeDayLabel(date)}</span>
          <span className="date-nav-long">
            <CalendarDays size={14} />
            {formatLongDate(date)}
          </span>
        </button>

        {open && (
          <div className="calendar-popover" role="dialog" aria-label="Выбор даты">
            <div className="calendar-head">
              <button
                type="button"
                className="icon-button"
                onClick={() => setView(new Date(year, month - 1, 1))}
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="calendar-title">{monthTitle(view)}</span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setView(new Date(year, month + 1, 1))}
                aria-label="Следующий месяц"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="calendar-weekdays">
              {WEEKDAYS.map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>

            <div className="calendar-grid" key={`${year}-${month}`}>
              {cells.map((day, index) => {
                if (day === null) return <span className="calendar-day is-empty" key={`empty-${index}`} />
                const key = dateKey(new Date(year, month, day))
                const classes = ['calendar-day']
                if (key === date) classes.push('is-selected')
                if (isToday(key)) classes.push('is-today')
                return (
                  <button type="button" key={day} className={classes.join(' ')} onClick={() => selectDay(day)}>
                    {day}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        className="icon-button"
        onClick={() => onChange(addDays(date, 1))}
        aria-label="Следующий день"
      >
        <ChevronRight size={20} />
      </button>

      {!isToday(date) && (
        <button type="button" className="button ghost small" onClick={() => onChange(dateKey(new Date()))}>
          Сегодня
        </button>
      )}
    </div>
  )
}
