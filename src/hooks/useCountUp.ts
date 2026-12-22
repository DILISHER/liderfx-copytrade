import { useEffect, useRef, useState } from 'react'

// Raqamni eski qiymatdan yangisiga silliq "sanab" o'tkazadi.
export function useCountUp(target: number, ms = 900) {
  const [value, setValue] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    const from = current.current
    const set = (v: number) => { current.current = v; setValue(v) }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || from === target) { set(target); return }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      set(p === 1 ? target : from + (target - from) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return value
}
