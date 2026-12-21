import { useEffect, useMemo, useRef, useState } from 'react'
import { BASKETS, SQUADS, TRADERS } from './data/mockData'
import { useTelegram } from './hooks/useTelegram'
import type {
  AppNotification, Basket, Copy, NotificationSettings, NotificationType, Squad, SquadJoin, Tab, Trader,
} from './types'
import { Marketplace } from './components/Marketplace'
import { Portfolio } from './components/Portfolio'
import { Dashboard } from './components/Dashboard'
import { AccountsPage, AnalyticsPage, CalendarPage, ComingSoonPage, JournalPage, MarketPage, ResultsPage } from './components/TradingPages'
import { Leaderboard } from './components/Leaderboard'
import { Notifications } from './components/Notifications'
import { Profile } from './components/Profile'
import { TraderDetail } from './components/TraderDetail'
import { AmountModal } from './components/AmountModal'
import { BottomNav } from './components/BottomNav'
import { TopBar } from './components/TopBar'
import { DrawerMenu } from './components/DrawerMenu'
import { WalletPage } from './components/WalletPage'
import { Settings } from './components/Settings'
import { ErrorBoundary } from './components/ErrorBoundary'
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
  wallet: 'Hamyon',
  accounts: 'MT5 hisoblar',
  results: 'Pozitsiyalar va tarix',
  journal: 'Jurnal',
  analytics: 'Statistika',
  calendar: 'Kalendar',
  markets: 'Bozorlar',
  leaderboard: 'Reyting',
  notifications: 'Bildirishnomalar',
  menu: 'Sozlamalar',
  register: 'Ro‘yxatdan o‘tish',
  support: 'Yordam',
}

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
  const [darkMode, setDarkMode] = useState(() => {
    const stored = localStorage.getItem('ct_dark_mode_v1')
    if (stored === '1') return true
    if (stored === '0') return false
    // Standart: CopyFX qorong'i mavzusi. Yorug' mavzu Sozlamalarda tanlanadi.
    return true
  })
  const [drawerOpen, setDrawerOpen] = useState(false)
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
  const [tradingMode, setTradingMode] = useState<'demo' | 'live'>(() => (localStorage.getItem('ct_trading_mode_v1') === 'live' ? 'live' : 'demo'))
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

  useEffect(() => {
    localStorage.setItem('ct_trading_mode_v1', tradingMode)
  }, [tradingMode])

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
      .catch(() => {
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
    if (!settings[key]) return
    setNotifications((prev) => [
      { id: `${Date.now()}-${Math.random()}`, type, title, body, time: 'Hozir', read: false },
      ...prev,
    ].slice(0, 60))
  }

  // Demo simulyatsiya: kopiyalarning PnL i va "savdo" xabarlari.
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

    const newsTimer = window.setInterval(() => {
      if (copies.length === 0) return
      const trader = TRADERS[Math.floor(Math.random() * TRADERS.length)]
      const symbol = trader.positions[Math.floor(Math.random() * trader.positions.length)]?.symbol ?? 'EUR/USD'
      notify('trades', 'trade', `${trader.name} yangi savdo ochdi`, `${symbol} · demo kopiyalaringizga ta'sir qilishi mumkin.`)
      if (Math.random() > 0.8) {
        notify('risk', 'risk', 'Xavf ogohlantirishi', `${trader.name} ning kunlik pasayishi ${trader.maxDrawdown}% ga yaqinlashdi.`)
      }
    }, 25000)

    return () => {
      window.clearInterval(pnlTimer)
      window.clearInterval(newsTimer)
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

  const copiedIds = useMemo(() => new Set(copies.map((c) => c.traderId)), [copies])
  const unread = notifications.filter((n) => !n.read).length

  const changeTab = (t: Tab) => {
    haptic('light')
    setSelected(null)
    setTab(t)
    // Yangi sahifa har doim tepadan ochilsin (eski scroll holati qolmasin).
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }))
  }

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

  const stopBasket = (b: Basket) => {
    const items = copies.filter((c) => c.basketId === b.id)
    const refund = items.reduce((s, c) => s + c.equity, 0)
    setBalance((prev) => +(prev + refund).toFixed(2))
    setCopies((prev) => prev.filter((c) => c.basketId !== b.id))
    notify('copy', 'copy', 'Basket tugatildi', `${b.name} · $${refund.toFixed(2)} qaytarildi.`)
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

  const openMt5Link = () => {
    changeTab('portfolio')
    // Hisoblar bo'lsa — rol, hajm va risk sozlamalariga; bo'lmasa — ulash formasiga.
    // Hisoblar serverdan kelguncha bir necha marta tekshiramiz.
    let tries = 0
    const jump = () => {
      const target = document.getElementById('mt5-accounts')
      if (target || tries >= 8) {
        (target ?? document.getElementById('mt5-account-link'))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      tries++
      window.setTimeout(jump, 150)
    }
    window.setTimeout(jump, 120)
  }

  return (
    <LanguageContext.Provider value={language}>
    <div className="app has-topbar">
      {!selected && (
        <TopBar
          title={TITLES[tab] ?? 'CopyFX'}
          unread={unread}
          tradingMode={tradingMode}
          onMenu={() => { haptic('light'); setDrawerOpen(true) }}
          onBell={() => changeTab('notifications')}
        />
      )}
      <DrawerMenu
        open={drawerOpen}
        active={tab}
        balance={balance}
        tradingMode={tradingMode}
        onClose={() => setDrawerOpen(false)}
        onNavigate={changeTab}
        onLinkAccount={openMt5Link}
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
                tradingMode={tradingMode}
                onTradingModeChange={setTradingMode}
                traders={TRADERS}
                onOpenTrader={openTrader}
                onSeeAllTraders={() => changeTab('market')}
                onOpenWallet={() => changeTab('wallet')}
                onOpenAccounts={() => changeTab('accounts')}
                onLinkAccount={openMt5Link}
                onOpenPosition={() => changeTab('portfolio')}
              />
            )}
            {tab === 'wallet' && <WalletPage onLinkAccount={openMt5Link} />}
            {tab === 'results' && <ResultsPage />}
            {tab === 'journal' && <JournalPage />}
            {tab === 'analytics' && <AnalyticsPage />}
            {tab === 'calendar' && <CalendarPage />}
            {tab === 'markets' && <MarketPage />}
            {tab === 'accounts' && <AccountsPage onAdd={openMt5Link} />}
            {tab === 'bots' && <ComingSoonPage title="My Bots" text="Bot strategiyalari va signallar" />}
            {tab === 'terminal' && <ComingSoonPage title="Trading Terminal" text="Jonli grafik va buyruqlar" />}
            {tab === 'signals' && <ComingSoonPage title="Signals" text="Treyder signallari oqimi" />}
            {tab === 'groups' && <ComingSoonPage title="My Groups" text="Guruh kopiyalari" />}
            {tab === 'subscription' && <ComingSoonPage title="Subscription" text="Tarif va kuzatuv rejasi" />}
            {tab === 'billing' && <ComingSoonPage title="Billing" text="To‘lovlar tarixi" />}
            {tab === 'support' && <ComingSoonPage title="Support" text="Yordam va aloqa" />}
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
              <Portfolio
                copies={copies}
                traders={TRADERS}
                baskets={BASKETS}
                squads={SQUADS}
                joins={joins}
                balance={balance}
                onOpenTrader={openTrader}
                onStop={stopCopy}
                onStopBasket={stopBasket}
                onLeaveSquad={leaveSquad}
                onTopUp={() => { setBalance((b) => b + 1000); haptic('success') }}
                onOpenSettings={() => document.getElementById('mt5-account-link')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                tradingMode={tradingMode}
                onTradingModeChange={setTradingMode}
              />
            )}
            {tab === 'leaderboard' && <Leaderboard traders={TRADERS} onOpen={openTrader} />}
            {tab === 'notifications' && (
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
                balance={balance}
                copies={copies.length}
                unread={unread}
                tradingMode={tradingMode}
                onNavigate={changeTab}
                onOpenMt5={openMt5Link}
              />
            )}
            {tab === 'register' && <Registration onDone={() => changeTab('menu')} />}
            {tab === 'menu' && (
              <Settings
                user={user}
                isTelegram={isTelegram}
                darkMode={darkMode}
                onDarkModeChange={setDarkMode}
                language={language}
                onLanguageChange={setLanguage}
                notificationSettings={settings}
                onOpenNotifications={() => changeTab('notifications')}
                onOpenRegister={() => changeTab('register')}
                onOpenPortfolio={() => changeTab('portfolio')}
                onOpenProfile={() => changeTab('profile')}
                onClearLocalData={() => { localStorage.clear(); window.location.reload() }}
                onNavigate={changeTab}
              />
            )}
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
