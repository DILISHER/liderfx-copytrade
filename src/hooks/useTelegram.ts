import { useEffect, useState } from 'react'

interface TgUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
}

interface WebApp {
  ready: () => void
  expand: () => void
  close: () => void
  enableClosingConfirmation?: () => void
  initData?: string
  initDataUnsafe?: { user?: TgUser }
  colorScheme?: string
  BackButton?: {
    show: () => void
    hide: () => void
    onClick: (cb: () => void) => void
    offClick: (cb: () => void) => void
  }
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void
  }
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp }
  }
}


export function useTelegram() {
  const [user, setUser] = useState<TgUser | null>(null)
  const [isTelegram, setIsTelegram] = useState(false)
  const [initData, setInitData] = useState('')

  useEffect(() => {
    const tg = window.Telegram?.WebApp
    if (!tg) return
    tg.ready()
    tg.expand()
    // Asosiy ekranda «Orqaga» ilovani birdan yopmasin — Telegram avval so'raydi.
    tg.enableClosingConfirmation?.()
    // initDataUnsafe faqat UI uchun; backend initData ni serverda tekshiradi.
    setUser(tg.initDataUnsafe?.user ?? null)
    setInitData(tg.initData ?? '')
    setIsTelegram(true)
  }, [])

  const haptic = (type: 'light' | 'success' | 'error' = 'light') => {
    const fb = window.Telegram?.WebApp?.HapticFeedback
    if (!fb) return
    if (type === 'light') fb.impactOccurred('light')
    else fb.notificationOccurred(type)
  }

  return { user, isTelegram, haptic, initData }
}
