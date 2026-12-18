import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, listMt5Accounts, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade, getMt5History } from '../backend'
import { money } from '../utils/format'
import { Sparkline } from './Sparkline'

function fmt(value: number | null | undefined, currency?: string | null) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return `${money(Number(value), 2)}${currency ? ` ${currency}` : ''}`.trim()
}

function signed(value: number | null | undefined, currency?: string | null) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const prefix = Number(value) > 0 ? '+' : ''
  return `${prefix}${fmt(value, currency)}`
}

export function Dashboard({ tradingMode, onOpenPosition }: {
  tradingMode: 'demo' | 'live'
  onOpenPosition?: (accountId: string, ticket: number) => void
}) {
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  const [history, setHistory] = useState<Mt5ClosedTrade[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!getBackendSession()) {
        await waitForBackendSession(30000)
        if (cancelled) return
        if (!getBackendSession()) { setLoading(false); return }
      }
      try {
        const [accData, hist] = await Promise.all([
          listMt5Accounts().catch(() => null),
          getMt5History(undefined, 200).catch(() => [] as Mt5ClosedTrade[]),
        ])
        if (cancelled) return
        if (accData) setAccounts(accData.accounts)
        setHistory(Array.isArray(hist) ? hist : [])
        setError('')
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Ma’lumotlar olinmadi')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    const timer = setInterval(() => { void load() }, 5000)
    return () => { cancelled = true; clearInterval(timer) }
  }, [reloadKey])

  const visibleAccounts = useMemo(
    () => accounts.filter((a) => tradingMode === 'demo' ? a.accountType === 'demo' : a.accountType !== 'demo'),
    [accounts, tradingMode],
  )

  const totals = useMemo(() => {
    let balance = 0
    let equity = 0
    let profit = 0
    let margin = 0
    let freeMargin = 0
    let hasBalance = false
    for (const a of visibleAccounts) {
      if (a.balance != null && Number.isFinite(Number(a.balance))) { balance += Number(a.balance); hasBalance = true }
      if (a.equity != null && Number.isFinite(Number(a.equity))) equity += Number(a.equity)
      if (a.profit != null && Number.isFinite(Number(a.profit))) profit += Number(a.profit)
      if (a.margin != null && Number.isFinite(Number(a.margin))) margin += Number(a.margin)
      if (a.freeMargin != null && Number.isFinite(Number(a.freeMargin))) freeMargin += Number(a.freeMargin)
    }
    const currency = visibleAccounts.find((a) => a.currency)?.currency || null
    const marginLevel = margin > 0 && equity > 0 ? (equity / margin) * 100 : null
    const openPositions = visibleAccounts.flatMap((a) => (a.positions || []).map((p) => ({ account: a, pos: p })))
    const floating = openPositions.reduce((sum, item) => sum + (Number(item.pos.profit) || 0), 0)
    const potential = openPositions.reduce((sum, item) => {
      const entry = Number(item.pos.price_open) || 0
      const tp = Number(item.pos.tp) || 0
      if (!(tp > 0)) return sum
      const contract = Number((item.pos as { contract?: number }).contract) || 0
      const diff = item.pos.type === 0 ? tp - entry : entry - tp
      return sum + diff * Number(item.pos.volume || 0) * contract
    }, 0)
    return {
      balance: hasBalance ? balance : null,
      equity: equity > 0 ? equity : (hasBalance ? balance + profit : null),
      profit,
      margin,
      freeMargin,
      marginLevel,
      currency,
      openPositions,
      floating,
      potential,
    }
  }, [visibleAccounts])

  const todayStart = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }, [])

  const today = useMemo(() => {
    const trades = history.filter((t) => t.closeTime != null && t.closeTime >= todayStart)
    const pnl = trades.reduce((sum, t) => sum + (Number(t.profit) || 0), 0)
    const wins = trades.filter((t) => Number(t.profit) > 0).length
    return { count: trades.length, pnl, wins }
  }, [history, todayStart])

  const derived = useMemo(() => {
    const accountIds = new Set(visibleAccounts.map((a) => a.id))
    const trades = history.filter((t) => !t.accountId || accountIds.has(t.accountId))
    const wins = trades.filter((t) => Number(t.profit) > 0)
    const losses = trades.filter((t) => Number(t.profit) < 0)
    const grossWin = wins.reduce((s, t) => s + Number(t.profit), 0)
    const grossLoss = Math.abs(losses.reduce((s, t) => s + Number(t.profit), 0))
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? null : null)
    let peak = 0
    let maxDd = 0
    const chronological = [...trades].sort((a, b) => (a.closeTime || 0) - (b.closeTime || 0))
    let cum = 0
    for (const t of chronological) {
      cum += Number(t.profit) || 0
      if (cum > peak) peak = cum
      const dd = peak - cum
      if (dd > maxDd) maxDd = dd
    }
    const winRate = trades.length ? (wins.length / trades.length) * 100 : null
    return { count: trades.length, wins: wins.length, losses: losses.length, grossWin, grossLoss, profitFactor, maxDd, winRate, net: grossWin - grossLoss }
  }, [history, visibleAccounts])

  const dailySeries = useMemo(() => {
    const byDay = new Map<string, number>()
    for (const t of history) {
      if (!t.closeTime) continue
      const key = new Date(t.closeTime).toISOString().slice(0, 10)
      byDay.set(key, (byDay.get(key) || 0) + (Number(t.profit) || 0))
    }
    const days = [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
    const out: number[] = [0]
    let cum = 0
    for (const [, pnl] of days) { cum += pnl; out.push(cum) }
    return out
  }, [history])

  const equityPoints = useMemo(() => {
    const chronological = [...history].sort((a, b) => (a.closeTime || 0) - (b.closeTime || 0))
    const points: number[] = [0]
    let cum = 0
    for (const t of chronological) {
      cum += Number(t.profit) || 0
      points.push(cum)
    }
    return points
  }, [history])


  if (loading && accounts.length === 0) {
    return (
      <div className="screen">
        <header className="page-head"><div><h1>Dashboard</h1><p>Yuklanmoqda…</p></div></header>
        <div className="dash-skeleton" aria-hidden="true" />
      </div>
    )
  }

  if (!getBackendSession()) {
    return (
      <div className="screen">
        <header className="page-head"><div><h1>Dashboard</h1><p>Telegram Mini App ichida oching</p></div></header>
        <div className="dash-empty">Hisoblar va bitimlar shu yerda ko‘rinadi. Ilovani @LiderFX_bot menyusidan oching.</div>
      </div>
    )
  }

  return (
    <div className="screen dash-screen">
      <header className="page-head dash-head">
        <div>
          <h1>Dashboard</h1>
          <p>{tradingMode === 'demo' ? 'Demo hisoblar · real pul ishtirok etmaydi' : 'Live hisoblar · haqiqiy operatsiyalar'}</p>
        </div>
        <button className="link-btn dash-refresh" type="button" onClick={() => setReloadKey((v) => v + 1)}>Yangilash</button>
      </header>

      {error && <p className="mt5-error">{error}</p>}

      {visibleAccounts.length === 0 ? (
        <div className="dash-empty">
          <strong>{tradingMode === 'demo' ? 'Demo hisob topilmadi' : 'Live hisob topilmadi'}</strong>
          <p>Portfel bo‘limidan MT5 hisob ulang — balans, margin va bitimlar shu yerda jonli ko‘rinadi.</p>
        </div>
      ) : (
        <>
          <section className="dash-hero dash-hero2">
            <div className="dash-hero-top">
              <span>Portfolio Value</span>
              <span className={`tag ${today.pnl >= 0 ? '' : 'r'}`}>{today.pnl >= 0 ? '+' : ''}{fmt(today.pnl, totals.currency)} bugun</span>
            </div>
            <div className="dash-hero-mid">
              <div>
                <div className="dash-hero-value">{fmt(totals.balance, totals.currency)}</div>
                <div className="dash-hero-sub">
                  <span>Equity <b>{fmt(totals.equity, totals.currency)}</b></span>
                  <span>Free margin <b>{totals.freeMargin ? fmt(totals.freeMargin, totals.currency) : '—'}</b></span>
                  <span>Margin level <b>{totals.marginLevel != null ? `${totals.marginLevel.toFixed(1)}%` : '—'}</b></span>
                </div>
              </div>
              <div className="dash-hero-spark">
                {equityPoints.length > 1 ? (
                  <Sparkline values={equityPoints} positive={derived.net >= 0} id="dashboard-hero-eq" height={64} />
                ) : (
                  <span className="muted">Graf:</span>
                )}
              </div>
            </div>
          </section>

          <div className="card dash-card dash-pnl-columns">
            <div className="dash-card-head">
              <strong>Open PNL — bitimlar bo‘yicha</strong>
              <span className={`tag ${totals.floating >= 0 ? '' : 'r'}`}>{signed(totals.floating, totals.currency)} · {totals.openPositions.length} bitim</span>
            </div>
            {totals.openPositions.length === 0 ? (
              <p className="muted">Ochiq bitim yo‘q — bitim ochilsa, PnL ustunlari shu yerda chiqadi.</p>
            ) : (
              <>
                <div className="dash-bars">
                  {totals.openPositions.map(({ account, pos }) => {
                    const pnl = Number(pos.profit) || 0
                    const maxAbs = Math.max(1, ...totals.openPositions.map((x) => Math.abs(Number(x.pos.profit) || 0)))
                    const h = Math.max(8, Math.min(100, Math.abs(pnl) / maxAbs * 100))
                    return (
                      <button key={`${account.id}:${pos.ticket}`} type="button" className="dash-bar-col" onClick={() => onOpenPosition?.(account.id, pos.ticket)}>
                        <span className="dash-bar-val">{signed(pnl, account.currency)}</span>
                        <i className={pnl >= 0 ? 'u' : 'd'} style={{ height: `${h}%` }} />
                        <span className="dash-bar-lbl">{pos.symbol}<br />{pos.type === 0 ? 'BUY' : 'SELL'} {pos.volume}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="dash-pnl-sum">
                  <span>Open PNL: <b className={totals.floating >= 0 ? 'up' : 'down'}>{signed(totals.floating, totals.currency)}</b></span>
                  <span>Potential: <b>{totals.potential > 0 ? signed(totals.potential, totals.currency) : '—'}</b></span>
                </div>
              </>
            )}
          </div>

          <div className="card dash-card">
            <div className="dash-card-head"><strong>Har bitim PnL chizig‘i</strong><span className="muted">Open + Potential</span></div>
            {totals.openPositions.length === 0 ? (
              <p className="muted">Ochiq bitimlar PnL chiziqlari shu yerda chiqadi.</p>
            ) : (
              <>
                {totals.openPositions.map(({ account, pos }) => {
                  const pnl = Number(pos.profit) || 0
                  const maxAbs = Math.max(1, ...totals.openPositions.map((x) => Math.abs(Number(x.pos.profit) || 0)))
                  const w = Math.min(100, Math.abs(pnl) / maxAbs * 100)
                  return (
                    <button key={`bar-${account.id}:${pos.ticket}`} type="button" className="dash-pnl-row" onClick={() => onOpenPosition?.(account.id, pos.ticket)}>
                      <span className="dash-pnl-sym">{pos.symbol} {pos.type === 0 ? 'BUY' : 'SELL'} {pos.volume}</span>
                      <span className="dash-pnl-track"><i className={pnl >= 0 ? 'w' : 'l'} style={{ width: `${w}%` }} /></span>
                      <b className={pnl >= 0 ? 'up' : 'down'}>{signed(pnl, account.currency)}</b>
                    </button>
                  )
                })}
                {totals.potential > 0 && (
                  <div className="dash-potential">
                    <small>TPgacha potensial (egri chiziq)</small>
                    <Sparkline values={totals.openPositions.map((x) => Number(x.pos.tp) > 0 ? Math.abs(Number(x.pos.tp) - Number(x.pos.price_open)) * Number(x.pos.volume || 0) * (Number((x.pos as { contract?: number }).contract) || 1) : 0)} positive={true} id="dash-potential2" height={52} />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card dash-card">
            <div className="dash-card-head"><strong>Daily PNL</strong><span className="muted">kunlar bo‘yicha egri</span></div>
            {dailySeries.length > 1 ? (
              <>
                <Sparkline values={dailySeries} positive={today.pnl >= 0} id="dash-daily" height={84} />
                <div className="dash-pnl-sum"><span>Bugun: <b className={today.pnl >= 0 ? 'up' : 'down'}>{signed(today.pnl, totals.currency)}</b></span><span>{today.count} bitim · {today.wins} yutuq</span></div>
              </>
            ) : (
              <p className="muted">Bugungi bitimlar yopilgach, kunlik egri chiziq chiqadi. Hozir: <b className={today.pnl >= 0 ? 'up' : 'down'}>{signed(today.pnl, totals.currency)}</b></p>
            )}
          </div>


          <div className="card dash-card">
            <div className="dash-card-head"><strong>Today's Statistics</strong><span className="tag">{today.count} bitim</span></div>
            <div className="dash-today2">
              <div className="dash-ring-wrap">
                <svg className="dash-ring" viewBox="0 0 84 84" aria-hidden="true">
                  <circle cx="42" cy="42" r="34" fill="none" stroke="var(--surface-2)" strokeWidth="10" />
                  <circle cx="42" cy="42" r="34" fill="none" stroke={today.pnl >= 0 ? 'var(--up)' : 'var(--down)'} strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={`${today.count ? (today.wins / today.count) * 213.6 : 0} 213.6`} transform="rotate(-90 42 42)" />
                </svg>
                <div className="dash-ring-center"><b>{today.count ? Math.round((today.wins / today.count) * 100) : 0}%</b><small>winrate</small></div>
              </div>
              <div className="dash-today">
                <div><small>Yutuqlar</small><strong className="up">{today.wins}</strong></div>
                <div><small>Zararlar</small><strong className="down">{today.count - today.wins}</strong></div>
                <div><small>Net P&amp;L</small><strong className={today.pnl >= 0 ? 'up' : 'down'}>{signed(today.pnl, totals.currency)}</strong></div>
                <div><small>Hisoblar</small><strong>{visibleAccounts.length} ulangan</strong></div>
              </div>
            </div>
            <div className="dash-risk">
              <small>Risk / Prosadka (tarix asosida)</small>
              <div className="dash-bar"><i style={{ width: `${Math.min(100, derived.maxDd > 0 ? (derived.maxDd / Math.max(derived.maxDd, Math.abs(derived.net) + derived.maxDd, 1)) * 100 : 0)}%` }} /></div>
              <span>Maks. pasayish: <b>{derived.maxDd ? fmt(derived.maxDd, totals.currency) : '—'}</b> · Net: <b className={derived.net >= 0 ? 'up' : 'down'}>{signed(derived.net, totals.currency)}</b></span>
            </div>
          </div>

          <div className="card dash-card">
            <div className="dash-card-head"><strong>Connected MT5 Accounts</strong><span className="tag">{visibleAccounts.length} hisob</span></div>
            {visibleAccounts.map((a) => (
              <div className="dash-account" key={a.id}>
                <div>
                  <strong>{a.role === 'trader' ? 'Treyder' : 'Follower'} · {a.loginMasked}</strong>
                  <small>{a.server} · {a.accountType.toUpperCase()} · {a.status}</small>
                </div>
                <div className="dash-account-nums">
                  <span>Balans <b>{fmt(a.balance, a.currency)}</b></span>
                  <span>Equity <b>{fmt(a.equity ?? a.balance, a.currency)}</b></span>
                  <span>Free margin <b>{fmt(a.freeMargin, a.currency)}</b></span>
                </div>
              </div>
            ))}
          </div>

          <div className="card dash-card dash-chart-card">
            <div className="dash-card-head"><strong>Daromad egrisi</strong><span className={derived.net >= 0 ? 'up' : 'down'}><b>{signed(derived.net, totals.currency)}</b></span></div>
            {equityPoints.length > 1 ? (
              <Sparkline values={equityPoints} positive={derived.net >= 0} id="dashboard-equity" height={110} />
            ) : (
              <p className="muted">Bir nechta yopilgan bitimdan keyin egri chiziq chiqadi.</p>
            )}
            <div className="dash-chart-range"><span>Boshlanish</span><span>{history.length} bitim</span><span>Hozir</span></div>
          </div>


          <div className="card dash-card">
            <div className="dash-card-head"><strong>PNL paneli</strong><span className="tag">jonli</span></div>
            {totals.openPositions.length === 0 ? (
              <p className="muted">Ochiq bitim yo‘q — bitim ochilsa, PnL ustunlari shu yerda chiqadi.</p>
            ) : (
              <>
                <div className="dash-pnl-sum">
                  <span>Open PNL: <b className={totals.floating >= 0 ? 'up' : 'down'}>{signed(totals.floating, totals.currency)}</b></span>
                  <span>Potential: <b>{totals.potential > 0 ? signed(totals.potential, totals.currency) : '—'}</b></span>
                </div>
                <div className="dash-pnl-bars">
                  {totals.openPositions.map(({ account, pos }) => {
                    const pnl = Number(pos.profit) || 0
                    const maxAbs = Math.max(1, ...totals.openPositions.map((x) => Math.abs(Number(x.pos.profit) || 0)))
                    const w = Math.min(100, Math.abs(pnl) / maxAbs * 100)
                    return (
                      <button key={`${account.id}:${pos.ticket}`} type="button" className="dash-pnl-row" onClick={() => onOpenPosition?.(account.id, pos.ticket)}>
                        <span className="dash-pnl-sym">{pos.symbol} {pos.type === 0 ? 'BUY' : 'SELL'} {pos.volume}</span>
                        <span className="dash-pnl-track"><i className={pnl >= 0 ? 'w' : 'l'} style={{ width: `${w}%` }} /></span>
                        <b className={pnl >= 0 ? 'up' : 'down'}>{signed(pnl, account.currency)}</b>
                      </button>
                    )
                  })}
                </div>
                {totals.potential > 0 && (
                  <div className="dash-potential">
                    <small>TPgacha potensial</small>
                    <Sparkline values={totals.openPositions.map((x) => Number(x.pos.tp) > 0 ? Math.abs(Number(x.pos.tp) - Number(x.pos.price_open)) * Number(x.pos.volume || 0) * (Number((x.pos as { contract?: number }).contract) || 1) : 0)} positive={true} id="dash-potential" height={44} />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card dash-card">
            <div className="dash-card-head"><strong>Open Trades</strong><span className="tag">{totals.openPositions.length} bitim</span></div>
            {totals.openPositions.length === 0 ? (
              <p className="muted">Hozir ochiq bitim yo‘q. Treyder bitim ochsa, shu yerda va Portfelda chiqadi.</p>
            ) : (
              totals.openPositions.map(({ account, pos }) => {
                const side = pos.type === 0 ? 'BUY' : 'SELL'
                const entry = Number(pos.price_open) || 0
                const riskDist = Number(pos.sl) > 0 ? Math.abs(entry - Number(pos.sl)) : 0
                const rewardDist = Number(pos.tp) > 0 ? Math.abs(Number(pos.tp) - entry) : 0
                const rr = riskDist > 0 && rewardDist > 0 ? (rewardDist / riskDist).toFixed(2) : '—'
                return (
                  <button
                    type="button"
                    className="dash-trade"
                    key={`${account.id}:${pos.ticket}`}
                    onClick={() => onOpenPosition?.(account.id, pos.ticket)}
                  >
                    <span className={`pos-side ${side === 'BUY' ? 'buy' : 'sell'}`}>{side}</span>
                    <span className="dash-trade-main">
                      <strong>{pos.symbol}</strong>
                      <small>{pos.volume} lot · Entry {pos.price_open} · Now {pos.price_current}</small>
                      <small>SL {pos.sl || '—'} · TP {pos.tp || '—'} · R/R {rr}</small>
                    </span>
                    <strong className={Number(pos.profit) >= 0 ? 'up' : 'down'}>{signed(Number(pos.profit) || 0, account.currency)}</strong>
                  </button>
                )
              })
            )}
          </div>
        </>
      )}
    </div>
  )
}
