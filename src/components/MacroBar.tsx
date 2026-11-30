import { formatNumber } from '../lib/format'

interface MacroBarProps {
  label: string
  value: number
  target: number
  color: string
  unit?: string
}

export default function MacroBar({ label, value, target, color, unit = 'г' }: MacroBarProps) {
  const percent = target > 0 ? Math.min((value / target) * 100, 100) : 0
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
        </span>
      </div>
      <div className="macro-track">
        <span style={{ width: `${percent}%`, background: over ? 'var(--warning)' : color }} />
      </div>
    </div>
  )
}
