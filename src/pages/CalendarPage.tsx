import { useState } from 'react'
import { Activity, CalendarRange } from 'lucide-react'
import MonthOverview from '../components/MonthOverview'
import InsightsPanel from '../components/InsightsPanel'
import type { Profile, Targets } from '../lib/types'

interface CalendarPageProps {
  date: string
  target: number
  profile: Profile
  targets: Targets
  onOpenDay: (date: string) => void
}

export default function CalendarPage({ date, target, profile, targets, onOpenDay }: CalendarPageProps) {
  const [tab, setTab] = useState<'calendar' | 'insights'>('calendar')

  return (
    <div className="page calendar-page">
      <header className="calendar-hero">
        <div>
          <span className="eyebrow">
            <CalendarRange size={14} />
            Календарь
          </span>
          <h1>{tab === 'calendar' ? 'Отчёт по дням' : 'Инсайты'}</h1>
          <p>
            {tab === 'calendar'
              ? 'Нажмите на день, чтобы открыть дневник за этот день.'
              : 'Средние значения, попадание в норму, вода и динамика веса.'}
          </p>
        </div>
        <div className="page-tabs" role="tablist" aria-label="Календарь и инсайты">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'calendar'}
            className={tab === 'calendar' ? 'active' : ''}
            onClick={() => setTab('calendar')}
          >
            <CalendarRange size={15} /> Календарь
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'insights'}
            className={tab === 'insights' ? 'active' : ''}
            onClick={() => setTab('insights')}
          >
            <Activity size={15} /> Инсайты
          </button>
        </div>
      </header>

      {tab === 'calendar' ? (
        <>
          <MonthOverview
            date={date}
            target={target}
            firstDayOfWeek={profile.firstDayOfWeek}
            onSelectDate={onOpenDay}
          />
          <p className="page-note">
            Дни без записей отмечены «—». Нажмите на любой день, чтобы открыть дневник и добавить еду.
          </p>
        </>
      ) : (
        <InsightsPanel date={date} targets={targets} />
      )}
    </div>
  )
}
