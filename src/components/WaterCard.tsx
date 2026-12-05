import { Droplets, Minus, Plus } from 'lucide-react'
import type { WaterEntry } from '../lib/types'
import { formatNumber } from '../lib/format'

interface WaterCardProps {
  entries: WaterEntry[]
  goalMl: number
  onAdd: (ml: number) => void
  onUndo: () => void
}

export default function WaterCard({ entries, goalMl, onAdd, onUndo }: WaterCardProps) {
  const total = entries.reduce((sum, item) => sum + item.ml, 0)
  const percent = goalMl > 0 ? Math.min(100, Math.round((total / goalMl) * 100)) : 0
  const last = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

  return (
    <section className="water-card panel" aria-label="Вода за день">
      <div className="water-head">
        <div className="water-icon">
          <Droplets size={20} />
        </div>
        <div>
          <span className="eyebrow">Вода</span>
          <h2>
            {formatNumber(total, 0)} <small>из {formatNumber(goalMl, 0)} мл</small>
          </h2>
        </div>
        <span className={`water-percent ${percent >= 100 ? 'is-done' : ''}`}>{percent}%</span>
      </div>
      <div className="water-track" role="progressbar" aria-valuemin={0} aria-valuemax={goalMl} aria-valuenow={Math.min(total, goalMl)}>
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="water-actions">
        <button type="button" className="button secondary small" onClick={() => onAdd(250)}>
          <Plus size={15} /> 250 мл
        </button>
        <button type="button" className="button secondary small" onClick={() => onAdd(500)}>
          <Plus size={15} /> 500 мл
        </button>
        <button
          type="button"
          className="button ghost small"
          onClick={onUndo}
          disabled={!last}
          aria-label="Убрать последнюю запись воды"
        >
          <Minus size={15} /> Убрать
        </button>
      </div>
    </section>
  )
}
