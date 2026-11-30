import { useEffect, useState } from 'react'

interface TgUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
}

interface ThemeParams {
  bg_color?: string
  text_color?: string
  hint_color?: string
  button_color?: string
  button_text_color?: string
  secondary_bg_color?: string
}

interface WebApp {
  ready: () => void
  expand: () => void
  close: () => void
  enableClosingConfirmation: () => void
  initData?: string
  initDataUnsafe?: { user?: TgUser }
  themeParams?: ThemeParams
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

function isLight(hex?: string): boolean {
  if (!hex) return false
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 140
}

function applyTheme(t: ThemeParams) {
  const root = document.documentElement.style
  if (t.bg_color) root.setProperty('--bg', t.bg_color)
  if (t.text_color) root.setProperty('--text', t.text_color)
  if (t.hint_color) root.setProperty('--muted', t.hint_color)
  if (t.button_color) root.setProperty('--accent', t.button_color)
  if (t.button_text_color) root.setProperty('--accent-text', t.button_text_color)
  if (t.secondary_bg_color) root.setProperty('--surface', t.secondary_bg_color)
  document.documentElement.setAttribute('data-theme', isLight(t.bg_color) ? 'light' : 'dark')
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
    if (tg.themeParams) applyTheme(tg.themeParams)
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
