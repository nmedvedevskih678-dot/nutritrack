import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Droplets, Plus, Undo2 } from 'lucide-react'
import { addWater, db, deleteWater } from '../lib/db'
import { formatNumber } from '../lib/format'

interface WaterCardProps {
  date: string
  goalMl: number
}

export default function WaterCard({ date, goalMl }: WaterCardProps) {
  const [custom, setCustom] = useState('')
  const [pulse, setPulse] = useState(0)
  const entries = useLiveQuery(() => db.water.where('date').equals(date).toArray(), [date])
  const total = useMemo(() => (entries ?? []).reduce((sum, entry) => sum + entry.ml, 0), [entries])
  const percent = goalMl > 0 ? Math.min(100, Math.round((total / goalMl) * 100)) : 0
  const last = entries?.length ? entries[entries.length - 1] : undefined

  const add = async (ml: number) => {
    await addWater(date, ml)
    setPulse((value) => value + 1)
  }

  const addCustom = async () => {
    const value = Number(custom.replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) return
    await add(value)
    setCustom('')
  }

  return (
    <section className="water-card">
      <div className="water-card-head">
        <span className={`water-icon ${pulse ? 'water-icon-pulse' : ''}`} key={pulse}>
          <Droplets size={18} />
        </span>
        <div>
          <span className="eyebrow">Вода</span>
          <h2>
            {formatNumber(total, 0)} <small>из {formatNumber(goalMl, 0)} мл</small>
          </h2>
        </div>
        <span className="water-percent" aria-live="polite">{percent}%</span>
      </div>

      <div className="water-track" aria-label={`Выпито ${percent}% воды`}>
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="water-actions">
        {[200, 250, 500].map((ml) => (
          <button key={ml} type="button" className="water-chip" onClick={() => void add(ml)}>
            <Plus size={14} />
            {ml} мл
          </button>
        ))}
        <label className="water-custom">
          <input
            type="number"
            min="1"
            max="3000"
            placeholder="Своё"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void addCustom()
            }}
          />
          <button type="button" onClick={() => void addCustom()} aria-label="Добавить воду">
            <Plus size={15} />
          </button>
        </label>
        {last && (
          <button
            type="button"
            className="icon-button water-undo"
            onClick={() => void deleteWater(last.id)}
            aria-label="Убрать последнюю запись воды"
          >
            <Undo2 size={16} />
          </button>
        )}
      </div>
    </section>
  )
}
