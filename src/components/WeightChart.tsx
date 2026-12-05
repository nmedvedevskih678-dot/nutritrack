import type { WeightEntry } from '../lib/types'
import { formatNumber } from '../lib/format'

interface WeightChartProps {
  weights: WeightEntry[]
  targetWeightKg?: number | null
  goalWeightKg?: number | null
}

export default function WeightChart({ weights, targetWeightKg, goalWeightKg }: WeightChartProps) {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-60)
  const goal = goalWeightKg ?? targetWeightKg ?? null
  if (sorted.length < 2) {
    return (
      <div className="weight-chart is-empty">
        <p>Добавьте минимум два взвешивания — появится график динамики.</p>
      </div>
    )
  }

  const width = 640
  const height = 220
  const padX = 34
  const padY = 24
  const values = sorted.map((item) => item.weightKg)
  if (goal && Number.isFinite(goal)) values.push(goal)
  const min = Math.min(...values) - 1
  const max = Math.max(...values) + 1
  const span = Math.max(0.2, max - min)
  const x = (index: number) => padX + (index / Math.max(1, sorted.length - 1)) * (width - padX * 2)
  const y = (value: number) => padY + ((max - value) / span) * (height - padY * 2)
  const line = sorted.map((item, index) => `${x(index)},${y(item.weightKg)}`).join(' ')
  const last = sorted[sorted.length - 1]
  const first = sorted[0]
  const change = last.weightKg - first.weightKg
  const average = sorted.reduce((sum, item) => sum + item.weightKg, 0) / sorted.length

  return (
    <div className="weight-chart">
      <div className="weight-chart-head">
        <span>
          Изменение: <strong>{change > 0 ? '+' : ''}{formatNumber(change, 1)} кг</strong>
        </span>
        <span>Среднее: <strong>{formatNumber(average, 1)} кг</strong></span>
        {goal && <span>Цель: <strong>{formatNumber(goal, 1)} кг</strong></span>}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`График веса: от ${formatNumber(first.weightKg, 1)} до ${formatNumber(last.weightKg, 1)} кг за ${sorted.length} измерений`}
      >
        {[0, 0.5, 1].map((part) => (
          <line
            key={part}
            x1={padX}
            x2={width - padX}
            y1={padY + part * (height - padY * 2)}
            y2={padY + part * (height - padY * 2)}
            className="chart-grid-line"
          />
        ))}
        {goal && (
          <line x1={padX} x2={width - padX} y1={y(goal)} y2={y(goal)} className="chart-goal-line" />
        )}
        <polyline points={line} className="chart-line" fill="none" />
        {sorted.map((item, index) => (
          <circle key={item.id} cx={x(index)} cy={y(item.weightKg)} r={index === sorted.length - 1 ? 5 : 3.5} className="chart-dot">
            <title>{`${item.date}: ${formatNumber(item.weightKg, 1)} кг`}</title>
          </circle>
        ))}
        <text x={padX} y={height - 4} className="chart-label">{sorted[0].date.slice(5)}</text>
        <text x={width - padX} y={height - 4} textAnchor="end" className="chart-label">{last.date.slice(5)}</text>
        <text x={padX} y={padY - 8} className="chart-label">{formatNumber(max - 1, 1)} кг</text>
        <text x={padX} y={height - padY + 12} className="chart-label">{formatNumber(min + 1, 1)} кг</text>
      </svg>
    </div>
  )
}
