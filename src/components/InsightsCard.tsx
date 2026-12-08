import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { TrendingUp } from 'lucide-react'
import { db } from '../lib/db'
import { addDays } from '../lib/date'
import { formatNumber } from '../lib/format'
import type { Targets } from '../lib/types'

interface InsightsCardProps {
  date: string
  targets: Targets
}

export default function InsightsCard({ date, targets }: InsightsCardProps) {
  const start = addDays(date, -6)
  const entries = useLiveQuery(
    () => db.entries.where('date').between(start, date, true, true).toArray(),
    [start, date],
  )
  const weights = useLiveQuery(
    () => db.weights.where('date').between(start, date, true, true).toArray(),
    [start, date],
  )

  const stats = useMemo(() => {
    const byDay = new Map<string, { kcal: number; protein: number }>()
    for (const entry of entries ?? []) {
      const current = byDay.get(entry.date) ?? { kcal: 0, protein: 0 }
      current.kcal += entry.kcal
      current.protein += entry.protein
      byDay.set(entry.date, current)
    }
    const days = [...byDay.values()]
    const avgKcal = days.length ? days.reduce((sum, day) => sum + day.kcal, 0) / days.length : 0
    const avgProtein = days.length ? days.reduce((sum, day) => sum + day.protein, 0) / days.length : 0
    const onTarget = days.filter(
      (day) => day.kcal >= targets.calories * 0.9 && day.kcal <= targets.calories * 1.1,
    ).length
    const sortedWeights = [...(weights ?? [])].sort((a, b) => a.date.localeCompare(b.date))
    const weightChange =
      sortedWeights.length > 1
        ? sortedWeights[sortedWeights.length - 1].weightKg - sortedWeights[0].weightKg
        : 0
    return { avgKcal, avgProtein, onTarget, days: days.length, weightChange }
  }, [entries, weights, targets])

  return (
    <section className="insights-card">
      <div className="insights-head">
        <span className="insights-icon">
          <TrendingUp size={18} />
        </span>
        <div>
          <span className="eyebrow">7 дней</span>
          <h2>Недельный пульс</h2>
        </div>
      </div>
      <div className="insights-grid">
        <div>
          <span>Среднее</span>
          <strong>{formatNumber(stats.avgKcal, 0)}</strong>
          <small>ккал/день</small>
        </div>
        <div>
          <span>Белок</span>
          <strong>{formatNumber(stats.avgProtein, 0)}</strong>
          <small>г/день</small>
        </div>
        <div>
          <span>В норме</span>
          <strong>
            {stats.onTarget}/{stats.days || 0}
          </strong>
          <small>дней</small>
        </div>
        <div>
          <span>Вес</span>
          <strong>
            {stats.weightChange > 0 ? '+' : ''}
            {formatNumber(stats.weightChange, 1)}
          </strong>
          <small>кг за период</small>
        </div>
      </div>
    </section>
  )
}
