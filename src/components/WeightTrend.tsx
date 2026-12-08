import { useMemo } from 'react'
import { formatNumber } from '../lib/format'
import { formatShortDate } from '../lib/date'
import type { WeightEntry } from '../lib/types'

interface WeightTrendProps {
  weights: WeightEntry[]
  targetWeightKg?: number | null
  targetDate?: string | null
}

export default function WeightTrend({ weights, targetWeightKg, targetDate }: WeightTrendProps) {
  const sorted = useMemo(
    () => [...weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-30),
    [weights],
  )

  const chart = useMemo(() => {
    if (sorted.length < 2) return null
    const values = sorted.map((entry) => entry.weightKg)
    if (targetWeightKg) values.push(targetWeightKg)
    const min = Math.min(...values) - 1
    const max = Math.max(...values) + 1
    const width = 520
    const height = 150
    const points = sorted.map((entry, index) => {
      const x = sorted.length === 1 ? 0 : (index / (sorted.length - 1)) * width
      const y = height - ((entry.weightKg - min) / Math.max(max - min, 0.1)) * height
      return { x, y, entry }
    })
    const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')
    const targetY = targetWeightKg
      ? height - ((targetWeightKg - min) / Math.max(max - min, 0.1)) * height
      : null
    return { points, path, targetY, width, height }
  }, [sorted, targetWeightKg])

  const projection = useMemo(() => {
    if (sorted.length < 2) return ''
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const days = Math.max(
      1,
      Math.round((new Date(last.date).getTime() - new Date(first.date).getTime()) / 86_400_000),
    )
    const perDay = (last.weightKg - first.weightKg) / days
    if (!targetWeightKg || Math.abs(perDay) < 0.005) return ''
    const remaining = targetWeightKg - last.weightKg
    if (remaining === 0) return 'Цель достигнута.'
    if (Math.sign(remaining) !== Math.sign(perDay)) return 'Тренд пока не ведёт к цели.'
    const daysToTarget = Math.ceil(Math.abs(remaining / perDay))
    if (daysToTarget > 730) return 'При текущем тренде цель дальше двух лет.'
    return `При текущем тренде цель примерно через ${daysToTarget} дн.`
  }, [sorted, targetWeightKg])

  return (
    <div className="weight-trend">
      {chart ? (
        <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label="График веса">
          <path className="weight-trend-grid" d={`M0,${chart.height} L${chart.width},${chart.height}`} />
          {chart.targetY !== null && (
            <line className="weight-trend-target" x1="0" x2={chart.width} y1={chart.targetY} y2={chart.targetY} />
          )}
          <path className="weight-trend-line" d={chart.path} />
          {chart.points.map((point) => (
            <circle key={point.entry.id} className="weight-trend-dot" cx={point.x} cy={point.y} r="4" />
          ))}
        </svg>
      ) : (
        <p className="muted-note">Добавьте минимум два взвешивания, чтобы увидеть график.</p>
      )}
      <div className="weight-trend-labels">
        {sorted.length > 0 && <span>{formatShortDate(sorted[0].date)}</span>}
        {targetDate && <span>Цель к {formatShortDate(targetDate)}</span>}
        {sorted.length > 1 && <span>{formatShortDate(sorted[sorted.length - 1].date)}</span>}
      </div>
      {projection && <p className="weight-trend-note">{projection}</p>}
      {targetWeightKg && (
        <p className="muted-note">
          Цель: {formatNumber(targetWeightKg, 1)} кг{targetDate ? ` к ${formatShortDate(targetDate)}` : ''}.
        </p>
      )}
    </div>
  )
}
