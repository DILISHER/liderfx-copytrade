import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, historyCacheKey, listMt5Accounts, peekCache, normalizeBalance, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade } from '../backend'
import { money } from '../utils/format'
import { Icon } from './Icons'
import { EquityChart, PERIODS, PeriodSeg, type PeriodId } from './EquityChart'
import { Ticker } from './Ticker'
import { TraderRow } from './TraderCard'
import { TradingModeSwitch } from './TradingModeSwitch'
import type { Trader } from '../types'

// CopyFX "Asosiy" ekrani. Ma'lumot: ulangan MT5 hisoblari va yopilgan bitimlar tarixi (backend).
// Hamma summalar USD ga keltiriladi (cent hisoblar ham), Hamyon sahifasi bilan bir xil.

const usd = (v: number | null) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const signedUsd = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

type Status = 'loading' | 'ready' | 'no-session'

export function Dashboard({
  tradingMode, onTradingModeChange, traders, onOpenTrader, onSeeAllTraders, onOpenWallet, onOpenAccounts, onLinkAccount, onOpenPosition,
}: {
  tradingMode: 'demo' | 'live'
  onTradingModeChange: (m: 'demo' | 'live') => void
  traders: Trader[]
  onOpenTrader: (t: Trader) => void
  onSeeAllTraders: () => void
  onOpenWallet: () => void
  onOpenAccounts: () => void
  onLinkAccount: () => void
  onOpenPosition: () => void
}) {
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => peekCache<{ accounts: Mt5Account[] }>('mt5:accounts')?.accounts ?? [])
  const [history, setHistory] = useState<Mt5ClosedTrade[]>(() => peekCache<Mt5ClosedTrade[]>(historyCacheKey(undefined, 200)) ?? [])
  const [status, setStatus] = useState<Status>(() => (getBackendSession() || peekCache('mt5:accounts') ? 'ready' : 'loading'))
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<PeriodId>('1O')

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const load = async () => {
      if (!getBackendSession()) {
        await waitForBackendSession(20000)
        if (cancelled) return
        if (!getBackendSession()) { setStatus('no-session'); return }
      }
      try {
        const [acc, hist] = await Promise.all([
          listMt5Accounts(),
          getMt5History(undefined, 200).catch(() => [] as Mt5ClosedTrade[]),
        ])
        if (cancelled) return
        setAccounts(acc.accounts)
        setHistory(Array.isArray(hist) ? hist : [])
        setError('')
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Ma’lumot olinmadi')
      } finally {
        if (!cancelled) setStatus('ready')
      }
      if (!cancelled) timer = window.setTimeout(() => { void load() }, 5000)
    }
    void load()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [])

  const visible = useMemo(
    () => accounts.filter((a) => (tradingMode === 'demo' ? a.accountType === 'demo' : a.accountType !== 'demo')),
    [accounts, tradingMode],
  )
  const copier = visible.find((a) => a.role === 'copier') ?? visible[0]

  const totals = useMemo(() => {
    let balance = 0, equity = 0, open = 0, free = 0, has = false
    for (const a of visible) {
      const b = normalizeBalance(a.balance, a.currency)
      if (Number.isFinite(b)) { balance += b; has = true }
      const e = normalizeBalance(a.equity ?? a.balance, a.currency)
      if (Number.isFinite(e)) equity += e
      const p = normalizeBalance(a.profit ?? 0, a.currency)
      if (Number.isFinite(p)) open += p
      const f = normalizeBalance(a.freeMargin ?? a.equity ?? a.balance, a.currency)
      if (Number.isFinite(f)) free += f
    }
    const positions = visible.flatMap((a) => (a.positions ?? []).map((pos) => ({ a, pos })))
    return { balance: has ? balance : null, equity: has ? equity : null, open, free: has ? free : null, positions }
  }, [visible])

  // Yopilgan bitimlar (shu rejimdagi hisoblar), vaqt bo'yicha.
  const trades = useMemo(() => {
    const ids = new Set(visible.map((a) => a.id))
    const cur = new Map(visible.map((a) => [a.id, a.currency]))
    return history
      .filter((t) => t.accountId && ids.has(t.accountId) && t.closeTime)
      .map((t) => ({ at: t.closeTime as number, p: normalizeBalance(num(t.profit), cur.get(t.accountId!) ?? null) || 0 }))
      .sort((x, y) => x.at - y.at)
  }, [history, visible])

  // Tanlangan davr: kapital egri chizig'i = hozirgi balans − davrdan keyingi foyda, keyin har bitim qo'shiladi.
  const view = useMemo(() => {
    const days = PERIODS.find((p) => p.id === period)?.days ?? 0
    const from = days ? Date.now() - days * 86400000 : 0
    const inPeriod = trades.filter((t) => t.at >= from)
    const profit = inPeriod.reduce((s, t) => s + t.p, 0)
    const end = totals.balance ?? 0
    const start = end - profit
    const curve = [start]
    let v = start
    for (const t of inPeriod) { v += t.p; curve.push(v) }
    if (totals.equity != null) curve.push(totals.equity)
    const pct = start > 0 ? (profit / start) * 100 : null
    return { profit, curve, pct, count: inPeriod.length }
  }, [trades, period, totals.balance, totals.equity])

  const topTraders = useMemo(() => [...traders].sort((a, b) => b.roi30d - a.roi30d).slice(0, 3), [traders])
  const copierCount = visible.filter((a) => a.role === 'copier' && !a.paused).length
  const loading = status === 'loading'
  const noSession = status === 'no-session'

  return (
    <div className="screen home">
      <Ticker />
      <TradingModeSwitch tradingMode={tradingMode} onTradingModeChange={onTradingModeChange} />

      <section className="panel flush">
        <button type="button" className="broker-row" onClick={copier ? onOpenAccounts : onLinkAccount}>
          <span className="ico"><Icon name="wallet" size={18} /></span>
          <div>
            <strong>{copier ? `MT5 · ${copier.loginMasked}` : 'Broker ulanmagan'}</strong>
            <small>
              {noSession ? 'Telegram ichida oching — hisoblar shu yerda ko‘rinadi'
                : copier ? `${copier.server} · ${visible.length} ta hisob`
                  : 'Hisobni ulang va nusxalashni boshlang'}
            </small>
          </div>
          <Icon name="chev" size={18} />
        </button>
      </section>

      <div className="lb">Umumiy kapital</div>
      <div className="bal">{loading ? '…' : usd(totals.equity)}</div>
      <div className="bal-sub">
        <span className={`pill ${view.profit >= 0 ? 'up' : 'down'}`}>
          <Icon name="trendUp" size={12} />
          {view.pct != null ? `${view.pct >= 0 ? '+' : '−'}${Math.abs(view.pct).toFixed(1)}%` : signedUsd(view.profit)}
        </span>
        <span className="label-sm">tanlangan davr · {view.count} bitim</span>
      </div>

      <EquityChart values={view.curve} id="home" />
      <PeriodSeg value={period} onChange={setPeriod} />

      {error && <p className="mt5-error">{error}</p>}
      {!loading && !noSession && totals.equity == null && (
        <p className="label-sm" style={{ marginTop: 8 }}>Hali {tradingMode === 'demo' ? 'demo' : 'real'} hisob yo‘q. MT5 hisobni ulang.</p>
      )}

      <div className="stats-row">
        <div><span className="lb">Foyda</span><b className={view.profit >= 0 ? 'up' : 'down'}>{loading ? '…' : signedUsd(view.profit)}</b></div>
        <div><span className="lb">Nusxalar</span><b>{loading ? '…' : `${copierCount} ta`}</b></div>
        <div><span className="lb">Erkin</span><b>{loading ? '…' : usd(totals.free)}</b></div>
      </div>

      <button type="button" className="btn-primary block home-wallet" onClick={onOpenWallet}>Hamyon · broker balansi</button>

      {totals.positions.length > 0 && (
        <>
          <div className="section-head">
            <h3>Ochiq bitimlar ({totals.positions.length})</h3>
            <button type="button" className="link-btn" onClick={onOpenPosition}>Portfel</button>
          </div>
          <section className="panel flush">
            {totals.positions.slice(0, 5).map(({ a, pos }) => {
              const buy = pos.type === 0
              const pnl = normalizeBalance(num(pos.profit), a.currency) || 0
              return (
                <button type="button" className="cfx-trade" key={`${a.id}:${pos.ticket}`} onClick={onOpenPosition}>
                  <div>
                    <strong>{pos.symbol} · {buy ? 'BUY' : 'SELL'}</strong>
                    <small>{pos.volume} lot · {pos.price_open} → {pos.price_current}</small>
                  </div>
                  <strong className={pnl >= 0 ? 'up' : 'down'}>{signedUsd(pnl)}</strong>
                </button>
              )
            })}
          </section>
        </>
      )}

      <div className="section-head">
        <h3>Tavsiya etilgan treyderlar</h3>
        <button type="button" className="link-btn" onClick={onSeeAllTraders}>Hammasi</button>
      </div>
      <section className="panel flush">
        {topTraders.map((t) => <TraderRow key={t.id} trader={t} onOpen={onOpenTrader} />)}
      </section>

      <section className="panel flush" style={{ marginTop: 14 }}>
        <button type="button" className="broker-row" onClick={onLinkAccount}>
          <div>
            <strong>Treyder bo‘ling</strong>
            <small>MT5 hisobingizni “Treyder” qiling — boshqalar nusxalaydi</small>
          </div>
          <Icon name="chev" size={18} />
        </button>
      </section>

      <p className="label-sm" style={{ textAlign: 'center', lineHeight: 1.5, marginTop: 16 }}>
        Forex savdosi yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi.
      </p>
    </div>
  )
}
