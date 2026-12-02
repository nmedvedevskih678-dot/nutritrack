import { formatNumber } from '../lib/format'

interface MacroBarProps {
  label: string
  value: number
  target: number
  color: string
  unit?: string
}

export default function MacroBar({ label, value, target, color, unit = 'г' }: MacroBarProps) {
  const rawPercent = target > 0 ? Math.round((value / target) * 100) : 0
  const width = Math.min(rawPercent, 100)
  const over = value > target

  return (
    <div className="macro-bar">
      <div className="macro-bar-head">
        <span className="macro-label">
          <i style={{ background: color }} />
          {label}
        </span>
        <span className={over ? 'macro-value is-over' : 'macro-value'}>
          {formatNumber(value, 1)} / {formatNumber(target, 0)} {unit}
          <em className="macro-percent">{rawPercent}%</em>
        </span>
      </div>
      <div className="macro-track">
        <span style={{ width: `${width}%`, background: over ? 'var(--warning)' : color }} />
      </div>
    </div>
  )
}
