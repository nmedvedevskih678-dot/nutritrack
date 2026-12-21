import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { formatNumber } from '../lib/format'
import { useCountUp } from '../lib/useCountUp'

interface CalorieRingProps {
  consumed: number
  target: number
  size?: number
}

const RADIUS = 76
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export default function CalorieRing({ consumed, target, size = 196 }: CalorieRingProps) {
  const safeTarget = Math.max(target, 1)
  const progress = Math.min(consumed / safeTarget, 1)
  const over = consumed > target
  const offset = CIRCUMFERENCE * (1 - progress)
  const color = over ? 'var(--warning)' : 'var(--success)'
  const counted = useCountUp(consumed, 420)
  const [drawn, setDrawn] = useState(false)
  const previous = useRef(consumed)
  const [milestone, setMilestone] = useState(0)

  useEffect(() => {
    const crossed = target > 0 && previous.current < target && consumed >= target
    previous.current = consumed
    if (!crossed) return
    const raf = requestAnimationFrame(() => setMilestone((value) => value + 1))
    return () => cancelAnimationFrame(raf)
  }, [consumed, target])

  useEffect(() => {
    const raf = requestAnimationFrame(() => setDrawn(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div
      className={`calorie-ring ${over ? 'is-over' : ''}`}
      style={{ width: size, height: size, '--ring-color': color } as CSSProperties}
      aria-label={`Съедено ${Math.round(consumed)} из ${Math.round(target)} килокалорий`}
    >
      {milestone > 0 && <span key={milestone} className="ring-milestone" aria-hidden="true" />}
      <svg viewBox="0 0 180 180" role="img" aria-hidden="true">
        <circle className="ring-track" cx="90" cy="90" r={RADIUS} />
        <circle
          className="ring-value"
          cx="90"
          cy="90"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={drawn ? offset : CIRCUMFERENCE}
        />
      </svg>
      <div className="ring-center">
        <span className="ring-kcal">{formatNumber(counted, 0)}</span>
        <span className="ring-unit">ккал</span>
        <span className="ring-target">из {formatNumber(target, 0)}</span>
      </div>
    </div>
  )
}
