import { CalendarRange } from 'lucide-react'
import MonthOverview from '../components/MonthOverview'
import { dateKey } from '../lib/date'

interface CalendarPageProps {
  date: string
  target: number
  onOpenDay: (date: string) => void
}

export default function CalendarPage({ date, target, onOpenDay }: CalendarPageProps) {
  return (
    <div className="page calendar-page">
      <header className="calendar-hero">
        <div>
          <span className="eyebrow">
            <CalendarRange size={14} />
            Календарь
          </span>
          <h1>Отчёт по дням</h1>
          <p>Классический календарь: нажмите на день, чтобы открыть отчёт за этот день.</p>
        </div>
        <button type="button" className="button secondary" onClick={() => onOpenDay(dateKey(new Date()))}>
          <CalendarRange size={16} />
          Открыть сегодня
        </button>
      </header>

      <MonthOverview date={date} target={target} onSelectDate={onOpenDay} />

      <p className="page-note">
        Дни без записей отмечены «—». Нажмите на любой день, чтобы открыть дневник и PDF-отчёт за этот день.
      </p>
    </div>
  )
}
