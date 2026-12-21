import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, listMt5Accounts, normalizeBalance, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade } from '../backend'
import { money } from '../utils/format'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { useCountUp } from '../hooks/useCountUp'
import { Sparkline } from './Sparkline'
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
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  const [history, setHistory] = useState<Mt5ClosedTrade[]>([])
  const [status, setStatus] = useState<Status>(() => (getBackendSession() ? 'ready' : 'loading'))
  const [error, setError] = useState('')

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

  const closed = useMemo(() => {
    const ids = new Set(visible.map((a) => a.id))
    const byAcc = new Map(visible.map((a) => [a.id, a.currency]))
    const trades = history
      .filter((t) => t.accountId && ids.has(t.accountId))
      .sort((x, y) => (x.closeTime ?? 0) - (y.closeTime ?? 0))
    const curve = [0]
    let cum = 0
    for (const t of trades) { cum += normalizeBalance(num(t.profit), byAcc.get(t.accountId!) ?? null) || 0; curve.push(cum) }
    const wins = trades.filter((t) => num(t.profit) > 0).length
    return { net: cum, curve, count: trades.length, winRate: trades.length ? Math.round((wins / trades.length) * 100) : null }
  }, [history, visible])

  const equityPct = totals.balance && totals.balance - closed.net > 0 ? (closed.net / (totals.balance - closed.net)) * 100 : null
  const topTraders = useMemo(() => [...traders].sort((a, b) => b.roi30d - a.roi30d).slice(0, 3), [traders])
  const loading = status === 'loading'
  const equityShown = useCountUp(totals.equity)

  return (
    <div className="screen">
      <TradingModeSwitch tradingMode={tradingMode} onTradingModeChange={onTradingModeChange} />

      <section className="panel flush">
        <button type="button" className="broker-row" onClick={copier ? onOpenAccounts : onLinkAccount}>
          <span className="ico"><Icon name="wallet" size={18} /></span>
          <div>
            <strong>{copier ? `MT5 · ${copier.loginMasked}` : 'Broker ulanmagan'}</strong>
            <small>
              {status === 'no-session' ? 'Telegram ichida oching — hisoblar shu yerda ko‘rinadi'
                : copier ? `${copier.server} · ${visible.length} ta hisob`
                  : 'MT5 hisobingizni ulang va nusxalashni boshlang'}
            </small>
          </div>
          <Icon name="arrow" size={16} />
        </button>
      </section>

      <div className="home-equity">
        <div className="label-sm">Umumiy kapital<InfoTip term="equity" /></div>
        <div className="big-num">{loading ? '…' : usd(equityShown)}</div>
        {closed.count > 0 && (
          <span className={`pill ${closed.net >= 0 ? 'up' : 'down'}`}>
            {signedUsd(closed.net)}{equityPct != null ? ` · ${equityPct >= 0 ? '+' : ''}${equityPct.toFixed(1)}%` : ''}
            <span className="label-sm" style={{ fontWeight: 500 }}>&nbsp;{closed.count} bitim</span>
          </span>
        )}
        {closed.curve.length > 2 && (
          <div style={{ marginTop: 10 }}>
            <Sparkline values={closed.curve} positive={closed.net >= 0} id="home-equity" height={96} />
          </div>
        )}
        {!loading && totals.equity == null && status !== 'no-session' && (
          <p className="label-sm" style={{ marginTop: 6 }}>Hali {tradingMode === 'demo' ? 'demo' : 'real'} hisob yo‘q. MT5 hisobni ulang.</p>
        )}
      </div>

      {error && <p className="mt5-error">{error}</p>}

      <div className="stats3">
        <div><small>Ochiq P&amp;L<InfoTip term="openpl" /></small><b className={totals.open >= 0 ? 'up' : 'down'}>{loading ? '…' : signedUsd(totals.open)}</b></div>
        <div><small>Bo‘sh marja<InfoTip term="freemargin" /></small><b>{loading ? '…' : usd(totals.free)}</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{closed.winRate == null ? '—' : `${closed.winRate}%`}</b></div>
      </div>

      <button type="button" className="btn-primary block" onClick={onOpenWallet}>Hamyon · broker balansi</button>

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
                  <span className={`pos-side ${buy ? 'buy' : 'sell'}`}>{buy ? 'BUY' : 'SELL'}</span>
                  <div>
                    <strong>{pos.symbol}</strong>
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

      <p className="label-sm" style={{ textAlign: 'center', lineHeight: 1.5, marginTop: 16 }}>
        Forex savdosi yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi.
      </p>
    </div>
  )
}
