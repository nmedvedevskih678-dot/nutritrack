import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, dateKey, formatLongDate, isToday, relativeDayLabel } from '../lib/date'

interface DateNavProps {
  date: string
  onChange: (date: string) => void
  onOpenCalendar: () => void
}

export default function DateNav({ date, onChange, onOpenCalendar }: DateNavProps) {
  return (
    <div className="date-nav">
      <button
        type="button"
        className="icon-button"
        onClick={() => onChange(addDays(date, -1))}
        aria-label="Предыдущий день"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="date-nav-center">
        <button type="button" className="date-nav-trigger" onClick={onOpenCalendar} aria-label="Открыть календарь">
          <span className="date-nav-relative">{relativeDayLabel(date)}</span>
          <span className="date-nav-long">
            <CalendarDays size={14} />
            {formatLongDate(date)}
          </span>
        </button>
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
