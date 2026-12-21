import { Fragment, useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, listMt5Accounts, listPublicTraders, normalizeBalance, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade, type PublicTrader } from '../backend'
import { money } from '../utils/format'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { useCountUp } from '../hooks/useCountUp'
import { Sparkline } from './Sparkline'
import { TraderRow } from './TraderCard'
import { LiveChart } from './LiveChart'
import type { Trader } from '../types'

// CopyFX "Asosiy" ekrani. Ma'lumot: ulangan MT5 hisoblari va yopilgan bitimlar tarixi (backend).
// Hamma summalar USD ga keltiriladi (cent hisoblar ham), Hamyon sahifasi bilan bir xil.

const usd = (v: number | null) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const signedUsd = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

type Status = 'loading' | 'ready' | 'no-session'

export function Dashboard({
  traders, onOpenTrader, onSeeAllTraders, onOpenPortfolio, onOpenHistory, onLinkAccount,
}: {
  traders: Trader[]
  onOpenTrader: (t: Trader) => void
  onSeeAllTraders: () => void
  onOpenPortfolio: () => void
  onOpenHistory: () => void
  onLinkAccount: () => void
}) {
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  const [history, setHistory] = useState<Mt5ClosedTrade[]>([])
  const [status, setStatus] = useState<Status>(() => (getBackendSession() ? 'ready' : 'loading'))
  const [error, setError] = useState('')
  const [directory, setDirectory] = useState<PublicTrader[]>([])
  const [openKey, setOpenKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listPublicTraders().then((items) => { if (!cancelled) setDirectory(items) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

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

  // Ulangan hamma hisoblar (demo ham, real ham) — alohida rejim almashtirgich yo'q.
  const visible = accounts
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

  // Nusxalanayotgan treyder(lar) bo'yicha panel: har bir follower hisob uchun.
  // followTraderIds bo'sh bo'lsa, agent hamma treyderni nusxalaydi.
  const panels = useMemo(() => {
    const nameOf = (id: string): string => {
      const own = accounts.find((a) => a.id === id)
      if (own) return `${own.loginMasked} · ${own.server}`
      const pub = directory.find((t) => t.id === id)
      if (pub) return pub.ownerName ? `${pub.ownerName} · ${pub.loginMasked}` : `${pub.loginMasked} · ${pub.server}`
      return 'Treyder'
    }
    return accounts.filter((a) => a.role === 'copier').map((a) => {
      const ids = a.followTraderIds ?? []
      const names = ids.length ? ids.map((id) => nameOf(id)) : accounts.filter((x) => x.role === 'trader').map((x) => nameOf(x.id))
      const trades = history
        .filter((t) => t.accountId === a.id)
        .sort((x, y) => (x.closeTime ?? 0) - (y.closeTime ?? 0))
      const curve = [0]
      let cum = 0
      for (const t of trades) { cum += normalizeBalance(num(t.profit), a.currency) || 0; curve.push(cum) }
      return { account: a, names, curve, net: cum, count: trades.length }
    })
  }, [accounts, directory, history])

  const equityPct = totals.balance && totals.balance - closed.net > 0 ? (closed.net / (totals.balance - closed.net)) * 100 : null
  const topTraders = useMemo(() => [...traders].sort((a, b) => b.roi30d - a.roi30d).slice(0, 3), [traders])
  const loading = status === 'loading'
  const equityShown = useCountUp(totals.equity)

  return (
    <div className="screen">
      <section className="panel flush">
        <button type="button" className="broker-row" onClick={copier ? onOpenPortfolio : onLinkAccount}>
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
          <p className="label-sm" style={{ marginTop: 6 }}>Hali hisob yo‘q. MT5 hisobni ulang.</p>
        )}
      </div>

      {error && <p className="mt5-error">{error}</p>}

      <div className="stats3">
        <div><small>Ochiq P&amp;L<InfoTip term="openpl" /></small><b className={totals.open >= 0 ? 'up' : 'down'}>{loading ? '…' : signedUsd(totals.open)}</b></div>
        <div><small>Bo‘sh marja<InfoTip term="freemargin" /></small><b>{loading ? '…' : usd(totals.free)}</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{closed.winRate == null ? '—' : `${closed.winRate}%`}</b></div>
      </div>

      {panels.length > 0 && (
        <div className="section-head"><h3>Nusxalanayotgan treyderlar</h3></div>
      )}
      {panels.map(({ account: a, names, curve, net, count }) => {
        const positions = a.positions ?? []
        const eq = normalizeBalance(a.equity ?? a.balance, a.currency)
        const open = normalizeBalance(a.profit ?? 0, a.currency) || 0
        return (
          <section className="panel cfx-follow" key={a.id}>
            <div className="cfx-follow-head">
              <span className="ico"><Icon name="copy" size={17} /></span>
              <div style={{ minWidth: 0 }}>
                <strong>{names.length ? names.join(', ') : 'Barcha treyderlar'}</strong>
                <small>{a.loginMasked} · {a.server}</small>
              </div>
              <span className={`badge ${a.paused ? '' : a.status === 'deployed' ? 'ok' : 'warn'}`}>
                {a.paused ? 'Pauza' : a.status === 'deployed' ? 'Faol' : 'Kutilmoqda'}
              </span>
            </div>

            <div className="stats-strip" style={{ margin: '12px 0' }}>
              <div><small>Equity</small><strong>{usd(eq)}</strong></div>
              <div><small>Ochiq P&amp;L</small><strong className={open >= 0 ? 'up' : 'down'}>{signedUsd(open)}</strong></div>
              <div><small>Yopilgan</small><strong className={net >= 0 ? 'up' : 'down'}>{count ? signedUsd(net) : '—'}</strong></div>
            </div>

            {curve.length > 2
              ? <Sparkline values={curve} positive={net >= 0} id={`follow-${a.id}`} height={72} />
              : <p className="label-sm" style={{ margin: '4px 0 8px' }}>Yopilgan bitimlar hali yo‘q — grafik bitimlar yopilgach chiqadi.</p>}

            <div className="label-sm" style={{ margin: '10px 0 4px' }}>Ochiq bitimlar ({positions.length})</div>
            {positions.length === 0 && <p className="label-sm" style={{ margin: 0 }}>Hozir ochiq bitim yo‘q.</p>}
            {positions.map((pos) => {
              const buy = pos.type === 0
              const pnl = normalizeBalance(num(pos.profit), a.currency) || 0
              const key = `${a.id}:${pos.ticket}`
              return (
                <Fragment key={key}>
                  <button type="button" className="cfx-trade" onClick={() => setOpenKey((k) => (k === key ? null : key))}>
                    <span className={`pos-side ${buy ? 'buy' : 'sell'}`}>{buy ? 'BUY' : 'SELL'}</span>
                    <div>
                      <strong>{pos.symbol}</strong>
                      <small>{pos.volume} lot · {pos.price_open} → {pos.price_current}</small>
                    </div>
                    <strong className={pnl >= 0 ? 'up' : 'down'}>{signedUsd(pnl)}</strong>
                  </button>
                  {openKey === key && <LiveChart accountId={a.id} ticket={pos.ticket} />}
                </Fragment>
              )
            })}

            <div className="cfx-follow-foot">
              <button type="button" className="link-btn" onClick={onOpenHistory}>Yopilgan bitimlar tarixi</button>
              <button type="button" className="link-btn" onClick={onOpenPortfolio}>Boshqarish</button>
            </div>
          </section>
        )
      })}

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
