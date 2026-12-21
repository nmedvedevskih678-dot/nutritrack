import { useEffect, useRef, useState } from 'react'

/**
 * Плавно подводит число к новому значению (600–800 мс).
 * Уважает prefers-reduced-motion: при reduce значение меняется мгновенно.
 */
export function useCountUp(value: number, duration = 640): number {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const from = fromRef.current
    const to = value

    if (from === to) return
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const start = performance.now()

    const tick = (now: number) => {
      const t = reduced || duration <= 0 ? 1 : Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      fromRef.current = from + (to - from) * eased
      setDisplay(fromRef.current)
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        fromRef.current = to
      }
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [value, duration])

  return display
}
