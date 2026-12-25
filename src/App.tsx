import { Channels } from './components/Channels'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BASKETS, SQUADS, TRADERS } from './data/mockData'
import { useTelegram } from './hooks/useTelegram'
import { useBackHandler, useInnerBack } from './hooks/useBack'
import { forgetCache } from './utils/cache'
import type {
  AppNotification, Basket, Copy, NotificationSettings, NotificationType, Squad, SquadJoin, Tab, Trader,
} from './types'
import { Marketplace } from './components/Marketplace'
import { Portfolio } from './components/Portfolio'
import { Dashboard } from './components/Dashboard'
import { AnalyticsPage, CalendarPage, ComingSoonPage, JournalPage, MarketPage, ResultsPage } from './components/TradingPages'
import { WinsFeed } from './components/WinsFeed'
import { Leaderboard } from './components/Leaderboard'
import { Notifications } from './components/Notifications'
import { Profile } from './components/Profile'
import { TraderDetail } from './components/TraderDetail'
import { AmountModal } from './components/AmountModal'
import { BottomNav, MAIN_TABS } from './components/BottomNav'
import { TopBar } from './components/TopBar'
import { DrawerMenu } from './components/DrawerMenu'
import { Mt5AccountLink } from './components/Mt5AccountLink'
import { useAccountMode } from './components/ModeBadge'
import { HelpPage } from './components/HelpPage'
import { NOTIFICATIONS } from './features'
import { SecurityCenter, LanguagePage, DevicesPage, FollowingPage } from './components/SecurityPages'
import { RealTraders } from './components/RealTrader'
import { LockScreen } from './components/LockScreen'
import { hasPin, PIN_KEY, BIO_KEY } from './utils/lock'
import { DeviceRevokedError, DEVICE_KEY, listDevices, getBackendSession } from './backend'
import { ErrorBoundary } from './components/ErrorBoundary'
import { RiskPage } from './components/RiskPage'
import { GuidePage } from './components/GuidePage'
import { Registration } from './components/Registration'
import { isLanguageId, LanguageContext, type LanguageId } from './i18n'
import { backendGetState, backendPutState, loginWithTelegram } from './backend'

const KEYS = {
  copies: 'ct_copies_v1',
  balance: 'ct_balance_v1',
  joins: 'ct_joins_v1',
  notifications: 'ct_notifs_v1',
  settings: 'ct_settings_v1',
}

// Yuqori paneldagi sarlavhalar (CopyFX: sarlavha ekranda emas, panelda).
const TITLES: Partial<Record<Tab, string>> = {
  dashboard: 'Asosiy',
  market: 'Treyderlar',
  portfolio: 'Portfel',
  profile: 'Profil',
  connect: 'Broker ulash',
  results: 'Pozitsiyalar va tarix',
  journal: 'Jurnal',
  analytics: 'Statistika',
  calendar: 'Kalendar',
  markets: 'Bozorlar',
  leaderboard: 'Reyting',
  notifications: 'Bildirishnomalar',
  security: 'Xavfsizlik markazi',
  language: 'Til',
  devices: 'Ulangan qurilmalar',
  following: 'Kuzatilayotgan treyderlar',
  payments: 'To‘lov usullari',
  channels: 'Kanallarim',
  mypage: 'Mening treyder sahifam',
  register: 'Ro‘yxatdan o‘tish',
  support: 'Yordam',
  risk: 'Risk menejment',
  guide: 'Qo‘llanma',
  wins: 'Foydali bitimlar',
}

const isMainTab = (t: Tab) => MAIN_TABS.some((m) => m.id === t)

const DEFAULT_SETTINGS: NotificationSettings = { trades: true, copy: true, risk: true, digest: false }

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function loadArray<T>(key: string, fallback: T[]): T[] {
  const value = load<unknown>(key, fallback)
  return Array.isArray(value) ? (value as T[]) : fallback
}

const WELCOME: AppNotification[] = [
  {
    id: 'welcome',
    title: 'Xush kelibsiz!',
    body: 'Demo rejimga xush kelibsiz. Kopiyalash boshlaganda va savdolar ochilganda xabarlar shu yerga keladi.',
    time: 'Hozir',
    type: 'system',
    read: false,
  },
]

type ModalState =
  | { kind: 'copy'; trader: Trader }
  | { kind: 'basket'; basket: Basket }
  | { kind: 'squad'; squad: Squad }
  | null

export default function App() {
  const { user, isTelegram, haptic, initData } = useTelegram()
  const [tab, setTab] = useState<Tab>('dashboard')
  const accountMode = useAccountMode(tab)
  const [darkMode, setDarkMode] = useState(() => {
    const stored = localStorage.getItem('ct_dark_mode_v1')
    if (stored === '1') return true
    if (stored === '0') return false
    // Standart: CopyFX qorong'i mavzusi. Yorug' mavzu Sozlamalarda tanlanadi.
    return true
  })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [locked, setLocked] = useState(hasPin)
  const [revoked, setRevoked] = useState(false)
  const [language, setLanguage] = useState<LanguageId>(() => { const raw = localStorage.getItem('ct_language_v1'); return isLanguageId(raw) ? raw : 'uz' })
  const [selected, setSelected] = useState<Trader | null>(null)
  const [modal, setModal] = useState<ModalState>(null)
  const [copies, setCopies] = useState<Copy[]>(() => loadArray(KEYS.copies, []))
  const [balance, setBalance] = useState<number>(() => {
    const raw = localStorage.getItem(KEYS.balance)
    const n = raw ? Number(raw) : NaN
    return Number.isFinite(n) ? n : 10000
  })
  const [joins, setJoins] = useState<SquadJoin[]>(() => loadArray(KEYS.joins, []))
  const [notifications, setNotifications] = useState<AppNotification[]>(() => loadArray(KEYS.notifications, WELCOME))
  const [settings, setSettings] = useState<NotificationSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...load(KEYS.settings, DEFAULT_SETTINGS),
  }))
  const [guardian, setGuardian] = useState({ enabled: true, stop: 10 })
  const guardianHandled = useRef<Set<string>>(new Set())
  const backendSession = useRef<string | null>(null)
  const backendHydrated = useRef(false)

  const syncBackend = (key: string, value: unknown) => {
    const session = backendSession.current
    if (!session || !backendHydrated.current) return
    void backendPutState(session, key, value).catch(() => {
      // Backend xatosi appni buzmasin; localStorage ham saqlanadi.
    })
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light')
    localStorage.setItem('ct_dark_mode_v1', darkMode ? '1' : '0')
  }, [darkMode])

  useEffect(() => {
    document.documentElement.lang = language
    localStorage.setItem('ct_language_v1', language)
  }, [language])

  // Backend `VITE_API_BASE` bo'lsa, initData serverda tekshiriladi.
  // `/api/state` ma'lumotlari remote; localStorage zaxira sifatida qoladi.
  useEffect(() => {
    if (!initData) return
    let cancelled = false
    backendHydrated.current = false

    let attempts = 0
    let retryTimer: number | undefined
    const runLogin = () => { void loginWithTelegram(initData)
      .then(async ({ session }) => {
        if (cancelled) return
        backendSession.current = session

        const [remoteCopies, remoteBalance, remoteJoins, remoteNotifications, remoteSettings] = await Promise.all([
          backendGetState(session, KEYS.copies).catch(() => null),
          backendGetState(session, KEYS.balance).catch(() => null),
          backendGetState(session, KEYS.joins).catch(() => null),
          backendGetState(session, KEYS.notifications).catch(() => null),
          backendGetState(session, KEYS.settings).catch(() => null),
        ])
        if (cancelled) return

        if (Array.isArray(remoteCopies)) setCopies(remoteCopies as Copy[])
        if (typeof remoteBalance === 'number' && Number.isFinite(remoteBalance)) setBalance(remoteBalance)
        if (typeof remoteBalance === 'string' && Number.isFinite(Number(remoteBalance))) setBalance(Number(remoteBalance))
        if (Array.isArray(remoteJoins)) setJoins(remoteJoins as SquadJoin[])
        if (Array.isArray(remoteNotifications)) setNotifications(remoteNotifications as AppNotification[])
        if (remoteSettings && typeof remoteSettings === 'object') {
          setSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, ...(remoteSettings as Partial<NotificationSettings>) }))
        }
        backendHydrated.current = true
      })
      .catch((error) => {
        if (error instanceof DeviceRevokedError) { if (!cancelled) setRevoked(true); return }
        // Server uxlab qolgan bo'lishi mumkin — bir necha marta qayta urinamiz.
        if (!cancelled && attempts < 12) {
          attempts++
          retryTimer = window.setTimeout(runLogin, 4000)
          return
        }
        backendSession.current = null
        backendHydrated.current = false
      })
    }
    runLogin()

    return () => { cancelled = true; if (retryTimer) window.clearTimeout(retryTimer) }
  }, [initData])

  // Ilova 1 daqiqadan ko'p fonda tursa, PIN qayta so'raladi.
  useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > 60000 && hasPin()) setLocked(true)
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  // Boshqa qurilmadan chiqarib tashlansa, 30 soniya ichida yopiladi.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!getBackendSession()) return
      void listDevices().catch((error) => { if (error instanceof DeviceRevokedError) setRevoked(true) })
    }, 30000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    localStorage.setItem(KEYS.copies, JSON.stringify(copies))
    syncBackend(KEYS.copies, copies)
  }, [copies])
  useEffect(() => {
    localStorage.setItem(KEYS.balance, String(balance))
    syncBackend(KEYS.balance, balance)
  }, [balance])
  useEffect(() => {
    localStorage.setItem(KEYS.joins, JSON.stringify(joins))
    syncBackend(KEYS.joins, joins)
  }, [joins])
  useEffect(() => {
    localStorage.setItem(KEYS.notifications, JSON.stringify(notifications))
    syncBackend(KEYS.notifications, notifications)
  }, [notifications])
  useEffect(() => {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings))
    syncBackend(KEYS.settings, settings)
  }, [settings])

  const notify = (key: keyof NotificationSettings, type: NotificationType, title: string, body: string) => {
    if (settings.enabled === false || !settings[key]) return
    setNotifications((prev) => [
      { id: `${Date.now()}-${Math.random()}`, type, title, body, time: 'Hozir', read: false },
      ...prev,
    ].slice(0, 60))
  }

  // Demo simulyatsiya: kopiyalarning PnL i.
  useEffect(() => {
    const pnlTimer = window.setInterval(() => {
      setCopies((prev) =>
        prev.map((c) => {
          const drift = (Math.random() - 0.46) * 0.22
          const pnl = +(c.pnl + drift).toFixed(2)
          return { ...c, pnl, equity: +(c.allocated * (1 + pnl / 100)).toFixed(2) }
        }),
      )
    }, 4000)

    return () => {
      window.clearInterval(pnlTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copies.length, settings])

  // AI Risk Guardian: chegaraga yetgan kopiyalarni avtomatik to'xtatadi.
  useEffect(() => {
    const hits = copies.filter(
      (c) =>
        c.guardianEnabled &&
        !c.guardianTriggered &&
        c.guardianStop !== undefined &&
        c.pnl <= -c.guardianStop &&
        !guardianHandled.current.has(c.id),
    )
    if (hits.length === 0) return

    hits.forEach((c) => guardianHandled.current.add(c.id))
    const refund = hits.reduce((s, c) => s + c.equity, 0)
    setBalance((b) => +(b + refund).toFixed(2))
    setCopies((prev) => prev.filter((c) => !hits.some((h) => h.id === c.id)))
    const names = hits.map((c) => TRADERS.find((t) => t.id === c.traderId)?.name ?? 'Treyder').join(', ')
    notify('risk', 'risk', 'Risk Guardian ishga tushdi', `${names} · $${refund.toFixed(2)} demo balansga qaytarildi.`)
    haptic('error')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copies, settings])

  const history = useRef<Tab[]>([])
  const inner = useInnerBack()
  // Menyu yoki oyna ochiq bo'lsa, «Orqaga» avval uni yopadi.
  useBackHandler(drawerOpen ? () => setDrawerOpen(false) : null)
  useBackHandler(modal ? () => setModal(null) : null)
  const backRef = useRef<(() => void) | null>(null)
  const canBack = inner !== null || selected !== null || tab !== 'dashboard'

  // Telegram sarlavhasidagi va Android'dagi «Orqaga» tugmasi ham shu funksiyani chaqiradi.
  useEffect(() => {
    const button = window.Telegram?.WebApp?.BackButton
    if (!button || !canBack || locked || revoked) return
    const run = () => backRef.current?.()
    button.onClick(run)
    button.show()
    return () => { button.offClick(run); button.hide() }
  }, [canBack, locked, revoked])

  const copiedIds = useMemo(() => new Set(copies.map((c) => c.traderId)), [copies])
  const unread = notifications.filter((n) => !n.read).length

  // replace: forma yopilib boshqa bo'limga o'tganda (orqaga qilganda forma qayta ochilmasin).
  const changeTab = (t: Tab, replace = false) => {
    haptic('light')
    setSelected(null)
    // Qayerdan kelinganini eslab qolamiz. Asosiy ekran — boshlanish nuqtasi.
    if (t === 'dashboard') history.current = []
    else if (t !== tab && !replace) history.current = [...history.current, tab].slice(-30)
    setTab(t)
    // Yangi sahifa har doim tepadan ochilsin (eski scroll holati qolmasin).
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }))
  }

  const goBack = () => {
    haptic('light')
    setSelected(null)
    let previous = history.current.pop()
    while (previous === tab) previous = history.current.pop()
    setTab(previous ?? 'dashboard')
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }))
  }

  // «Orqaga»: avval ichki oyna yopiladi, keyin oldingi bo'limga qaytiladi.
  const back = inner ? inner.run : selected ? () => setSelected(null) : tab !== 'dashboard' ? goBack : null
  backRef.current = back

  const openTrader = (t: Trader) => {
    haptic('light')
    setSelected(t)
  }

  const confirmCopy = (amount: number) => {
    if (modal?.kind !== 'copy') return
    const t = modal.trader
    setCopies((prev) => [{
      id: `${Date.now()}`, traderId: t.id, allocated: amount, equity: amount, pnl: 0, startedAt: 'Bugun',
      guardianEnabled: guardian.enabled, guardianStop: guardian.stop,
    }, ...prev])
    setBalance((b) => +(b - amount).toFixed(2))
    notify('copy', 'copy', 'Kopiya boshlandi', `${t.name} ni $${amount} bilan kopiyalash boshlandi.`)
    setModal(null)
    setSelected(null)
    setTab('portfolio')
    haptic('success')
  }

  const confirmBasket = (amount: number) => {
    if (modal?.kind !== 'basket') return
    const b = modal.basket
    const newCopies: Copy[] = b.members.map((m, i) => ({
      id: `${Date.now()}-${i}`,
      traderId: m.traderId,
      allocated: +((amount * m.weight) / 100).toFixed(2),
      equity: +((amount * m.weight) / 100).toFixed(2),
      pnl: 0,
      startedAt: 'Bugun',
      basketId: b.id,
      basketName: b.name,
      guardianEnabled: guardian.enabled,
      guardianStop: guardian.stop,
    }))
    setCopies((prev) => [...newCopies, ...prev])
    setBalance((prev) => +(prev - amount).toFixed(2))
    notify('copy', 'copy', 'Basket kopiyalanmoqda', `${b.name} · ${b.members.length} treyderga $${amount} taqsimlandi.`)
    setModal(null)
    setTab('portfolio')
    haptic('success')
  }

  const confirmSquad = (amount: number) => {
    if (modal?.kind !== 'squad') return
    const s = modal.squad
    setJoins((prev) => [{ id: `${Date.now()}`, squadId: s.id, amount }, ...prev])
    setCopies((prev) => [{
      id: `${Date.now()}-squad`, traderId: s.traderId, allocated: amount, equity: amount, pnl: 0,
      startedAt: 'Bugun', squadId: s.id,
      guardianEnabled: guardian.enabled, guardianStop: guardian.stop,
    }, ...prev])
    setBalance((prev) => +(prev - amount).toFixed(2))
    notify('copy', 'copy', "Squadga qo'shildingiz", `${s.name} · hissangiz $${amount}.`)
    setModal(null)
    setTab('portfolio')
    haptic('success')
  }

  const stopCopy = (c: Copy) => {
    setBalance((b) => +(b + c.equity).toFixed(2))
    setCopies((prev) => prev.filter((x) => x.id !== c.id))
    notify('copy', 'copy', "Kopiya to'xtatildi", `$${c.equity.toFixed(2)} demo balansga qaytarildi.`)
    setSelected(null)
    haptic('success')
  }

  const leaveSquad = (s: Squad) => {
    const join = joins.find((j) => j.squadId === s.id)
    if (join) setBalance((prev) => +(prev + join.amount).toFixed(2))
    setJoins((prev) => prev.filter((j) => j.squadId !== s.id))
    setCopies((prev) => prev.filter((c) => !(c.squadId === s.id && c.traderId === s.traderId)))
    notify('copy', 'copy', 'Squaddan chiqdingiz', `${s.name} guruhidagi hissangiz qaytarildi.`)
    haptic('success')
  }

  const activeCopy = selected ? copies.find((c) => c.traderId === selected.id) : undefined
  const userName = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'

  const openMt5Link = () => {
    changeTab('connect')
  }

  if (revoked) forgetCache()
  if (revoked) return <div className="lock"><h2>Qurilma chiqarib tashlangan</h2><p>Kirish uchun asosiy qurilmangizdan Profil → Ulangan qurilmalar bo‘limida ruxsat bering.</p></div>
  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />

  return (
    <LanguageContext.Provider value={language}>
    <div className="app has-topbar">
      {!selected && (
        <TopBar
          dark={darkMode}
          onToggleTheme={() => { haptic('light'); setDarkMode((v: boolean) => !v) }}
          title={TITLES[tab] ?? 'CopyFX'}
          unread={unread}
          showBell={tab === 'dashboard'}
          mode={tab === 'dashboard' ? accountMode : null}
          onMenu={() => { haptic('light'); setDrawerOpen(true) }}
          // Asosiy 4 bo'limda menyu qoladi; ← faqat ichki oynalarda.
          onBack={!isMainTab(tab) || (inner && !drawerOpen && !modal) ? back : null}
          onBell={() => changeTab('notifications')}
        />
      )}
      <DrawerMenu
        open={drawerOpen}
        active={tab}
        userName={userName}
        onClose={() => setDrawerOpen(false)}
        onNavigate={changeTab}
      />
      <div className="content">
        <ErrorBoundary key={`${tab}-${selected?.id ?? ''}`}>
        {selected ? (
          <TraderDetail
            key={selected.id}
            trader={selected}
            copy={activeCopy}
            onBack={() => setSelected(null)}
            onCopy={(t) => setModal({ kind: 'copy', trader: t })}
            onStop={stopCopy}
          />
        ) : (
          <>
            {tab === 'dashboard' && (
              <Dashboard
                traders={TRADERS}
                onOpenTrader={openTrader}
                onSeeAllTraders={() => changeTab('market')}
                onOpenPortfolio={() => changeTab('portfolio')}
              />
            )}
            {tab === 'connect' && <div className="screen"><Mt5AccountLink onDone={() => changeTab('portfolio', true)} /></div>}
            {tab === 'results' && <ResultsPage />}
            {tab === 'journal' && <JournalPage />}
            {tab === 'risk' && <RiskPage />}
            {tab === 'guide' && <GuidePage />}
            {tab === 'wins' && <WinsFeed />}
            {tab === 'analytics' && <AnalyticsPage />}
            {tab === 'calendar' && <CalendarPage />}
            {tab === 'markets' && <MarketPage />}
            {tab === 'bots' && <ComingSoonPage title="My Bots" text="Bot strategiyalari va signallar" />}
            {tab === 'terminal' && <ComingSoonPage title="Trading Terminal" text="Jonli grafik va buyruqlar" />}
            {tab === 'signals' && <ComingSoonPage title="Signals" text="Treyder signallari oqimi" />}
            {tab === 'groups' && <ComingSoonPage title="My Groups" text="Guruh kopiyalari" />}
            {tab === 'subscription' && <ComingSoonPage title="Subscription" text="Tarif va kuzatuv rejasi" />}
            {tab === 'billing' && <ComingSoonPage title="Billing" text="To‘lovlar tarixi" />}
            {tab === 'support' && <HelpPage />}
            {tab === 'market' && (
              <Marketplace
                traders={TRADERS}
                baskets={BASKETS}
                squads={SQUADS}
                joins={joins}
                copiedIds={copiedIds}
                onOpen={openTrader}
                onCopyBasket={(basket) => setModal({ kind: 'basket', basket })}
                onJoinSquad={(squad) => setModal({ kind: 'squad', squad })}
                onLeaveSquad={leaveSquad}
              />
            )}
            {tab === 'portfolio' && (
              <Portfolio />
            )}
            {tab === 'leaderboard' && <Leaderboard traders={TRADERS} onOpen={openTrader} />}
            {NOTIFICATIONS && tab === 'notifications' && (
              <Notifications
                notifications={notifications}
                settings={settings}
                onToggle={(key) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }))}
                onMarkAll={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                onTest={() => {
                  setNotifications((prev) => [{
                    id: `${Date.now()}-test`, type: 'system', title: 'Test xabar',
                    body: 'Bu xabar Telegram bot orqali yuborilgandek ko‘rinadi.', time: 'Hozir', read: false,
                  }, ...prev])
                  haptic('success')
                }}
              />
            )}
            {tab === 'profile' && (
              <Profile
                user={user}
                isTelegram={isTelegram}
                onNavigate={changeTab}
                onLinkAccount={openMt5Link}
                language={language}
                notificationsOn={settings.enabled !== false}
                onNotificationsChange={(enabled) => setSettings((prev) => ({ ...prev, enabled }))}
              />
            )}
            {tab === 'register' && <Registration onDone={() => changeTab('profile', true)} />}
            {tab === 'security' && (
              <SecurityCenter
                onClearLocalData={() => {
                  // Qurilma belgisi va PIN saqlanadi.
                  const keep = [DEVICE_KEY, PIN_KEY, BIO_KEY].map((k) => [k, localStorage.getItem(k)] as const)
                  localStorage.clear()
                  for (const [k, v] of keep) if (v) localStorage.setItem(k, v)
                  window.location.reload()
                }}
              />
            )}
            {tab === 'language' && <LanguagePage language={language} onChange={(v) => { setLanguage(v); goBack() }} />}
            {tab === 'devices' && <DevicesPage />}
            {tab === 'payments' && <div className="screen"><section className="panel"><p className="st-text">To‘lov usuli tayyorlanmoqda. Ulanganda shu yerda ko‘rinadi.</p></section></div>}
            {tab === 'mypage' && <div className="screen"><RealTraders mine /></div>}
            {tab === 'channels' && <Channels />}
            {tab === 'following' && <FollowingPage onOpenMarket={() => changeTab('market')} />}
          </>
        )}
        </ErrorBoundary>
      </div>

      <BottomNav active={tab} onChange={changeTab} />

      {modal?.kind === 'copy' && (
        <AmountModal
          title={modal.trader.name}
          subtitle={modal.trader.handle}
          emoji={modal.trader.avatar}
          color={modal.trader.color}
          min={modal.trader.minCopy}
          balance={balance}
          confirmLabel="Kopiyalashni boshlash"
          guardian={guardian}
          onGuardianChange={setGuardian}
          meta={[{ label: 'Fee', value: `${modal.trader.fee}%` }, { label: 'Rejim', value: 'Demo' }]}
          onClose={() => setModal(null)}
          onConfirm={confirmCopy}
        />
      )}
      {modal?.kind === 'basket' && (
        <AmountModal
          title={modal.basket.name}
          subtitle={`${modal.basket.members.length} treyder · basket`}
          emoji={modal.basket.emoji}
          color={modal.basket.color}
          min={25}
          balance={balance}
          confirmLabel="Basketni kopiyalash"
          guardian={guardian}
          onGuardianChange={setGuardian}
          meta={modal.basket.members.map((m) => {
            const t = TRADERS.find((x) => x.id === m.traderId)!
            return { label: t.name.split(' ')[0], value: `${m.weight}%` }
          })}
          onClose={() => setModal(null)}
          onConfirm={confirmBasket}
        />
      )}
      {modal?.kind === 'squad' && (
        <AmountModal
          title={modal.squad.name}
          subtitle={`Guruh kopiyasi · ${modal.squad.members} a'zo`}
          emoji={modal.squad.emoji}
          color={modal.squad.color}
          min={25}
          balance={balance}
          confirmLabel="Guruhga qo'shilish"
          guardian={guardian}
          onGuardianChange={setGuardian}
          meta={[{ label: 'Maqsad', value: `$${modal.squad.target}` }, { label: 'Rejim', value: 'Demo' }]}
          onClose={() => setModal(null)}
          onConfirm={confirmSquad}
        />
      )}
    </div>
    </LanguageContext.Provider>
  )
}
