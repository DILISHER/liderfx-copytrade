import { useEffect, useState } from 'react'

const KEY = 'ct_hide_balance_v1'
const EVENT = 'ct-hide-balance'
const read = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

// Balansni begona ko‘zlardan yashirish: Asosiy va menyu bitta holatni ishlatadi.
export function useHideBalance(): [boolean, () => void] {
  const [hidden, setHidden] = useState(read)
  useEffect(() => {
    const sync = () => setHidden(read())
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])
  const toggle = () => {
    const next = !hidden
    try { localStorage.setItem(KEY, next ? '1' : '0') } catch { /* xotira yopiq */ }
    setHidden(next)
    window.dispatchEvent(new Event(EVENT))
  }
  return [hidden, toggle]
}
