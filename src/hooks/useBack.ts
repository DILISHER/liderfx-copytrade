import { useEffect, useRef, useSyncExternalStore } from 'react'

// Ichki oynalar (masalan, treyder profili) «Orqaga» tugmasiga o'z yopish funksiyasini beradi.
type Entry = { run: () => void }
const stack: Entry[] = []
const subscribers = new Set<() => void>()
const emit = () => subscribers.forEach((f) => f())
const subscribe = (f: () => void) => { subscribers.add(f); return () => { subscribers.delete(f) } }

export function useBackHandler(run: (() => void) | null) {
  const latest = useRef(run)
  latest.current = run
  const active = run !== null
  useEffect(() => {
    if (!active) return
    const entry = { run: () => latest.current?.() }
    stack.push(entry)
    emit()
    return () => { stack.splice(stack.indexOf(entry), 1); emit() }
  }, [active])
}

export const useInnerBack = () => useSyncExternalStore(subscribe, () => stack[stack.length - 1] ?? null)
