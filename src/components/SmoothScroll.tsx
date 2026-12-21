import { useEffect, type ReactNode } from 'react'
import Lenis from 'lenis'

export default function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({
      smoothWheel: true,
      lerp: 0.1,
      anchors: true,
      prevent: (node) => Boolean(node.closest('.modal, .modal-backdrop, input, textarea, select')),
    })
    let frame = 0
    const tick = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [])
  return <>{children}</>
}
