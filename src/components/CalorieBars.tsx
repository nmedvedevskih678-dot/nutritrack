import type { DayInsight } from '../lib/insights'
import { formatNumber } from '../lib/format'

interface CalorieBarsProps {
  days: DayInsight[]
  target: number
  daysCount?: number
}

export default function CalorieBars({ days, target, daysCount = 14 }: CalorieBarsProps) {
  const visible = days.slice(-daysCount)
  const maxValue = Math.max(target, ...visible.map((day) => day.kcal), 1) * 1.1
  return (
    <div className="calorie-bars" role="img" aria-label={`Калории по дням, цель ${formatNumber(target, 0)} ккал`}>
      <div className="calorie-bars-track">
        <span className="calorie-target-line" style={{ bottom: `${(target / maxValue) * 100}%` }} />
        {visible.map((day) => {
          const height = Math.max(2, (day.kcal / maxValue) * 100)
          const status = day.kcal === 0 ? 'empty' : day.kcal > target * 1.1 ? 'over' : day.kcal < target * 0.9 ? 'under' : 'on'
          return (
            <div
              key={day.date}
              className={`calorie-bar is-${status}`}
              style={{ height: `${height}%` }}
              title={`${day.date}: ${formatNumber(day.kcal, 0)} ккал`}
            >
              <span>{Number(day.date.slice(8))}</span>
            </div>
          )
        })}
      </div>
      <div className="calorie-bars-legend">
        <span><i className="dot on" /> В норме</span>
        <span><i className="dot under" /> Недобор</span>
        <span><i className="dot over" /> Перебор</span>
      </div>
    </div>
  )
}
