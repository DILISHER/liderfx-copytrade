import { useEffect, useRef, useState } from 'react'

// CopyFX: katta raqam (umumiy kapital) qiymat kelganda 0 dan sanab chiqadi.
// "Animatsiyani kamaytirish" yoqilgan bo'lsa, qiymat darhol ko'rsatiladi.
export function useCountUp(target: number | null, ms = 900): number | null {
  const [value, setValue] = useState<number | null>(target)
  const from = useRef(0)

  useEffect(() => {
    if (target == null || !Number.isFinite(target)) {
      setValue(target)
      return
    }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      from.current = target
      setValue(target)
      return
    }
    const start = from.current
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const eased = 1 - Math.pow(1 - k, 3)
      const cur = start + (target - start) * eased
      from.current = cur
      setValue(cur)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])

  return value
}
