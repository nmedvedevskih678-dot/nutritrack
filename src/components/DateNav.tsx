import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, dateKey, formatLongDate, isToday, relativeDayLabel } from '../lib/date'

interface DateNavProps {
  date: string
  onChange: (date: string) => void
}

export default function DateNav({ date, onChange }: DateNavProps) {
  return (
    <div className="date-nav">
      <button type="button" className="icon-button" onClick={() => onChange(addDays(date, -1))} aria-label="Предыдущий день">
        <ChevronLeft size={20} />
      </button>
      <label className="date-nav-center">
        <span className="date-nav-relative">{relativeDayLabel(date)}</span>
        <span className="date-nav-long">
          <CalendarDays size={14} />
          {formatLongDate(date)}
        </span>
        <input type="date" value={date} onChange={(event) => event.target.value && onChange(event.target.value)} />
      </label>
      <button type="button" className="icon-button" onClick={() => onChange(addDays(date, 1))} aria-label="Следующий день">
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
