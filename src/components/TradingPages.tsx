import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, historyCacheKey, listMt5Accounts, peekCache, getReadOnlyMarket, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade } from '../backend'
import { money } from '../utils/format'

function fmtNum(value: number | null | undefined) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return money(Number(value), 2)
}

function closeCause(t: Mt5ClosedTrade) {
  const reason = String(t.reason || '').toLowerCase()
  if (reason.includes('[tp]') || reason.includes('take profit')) return 'TP'
  if (reason.includes('[sl]') || reason.includes('stop loss')) return 'SL'
  if (t.tp > 0 && t.closePrice != null) {
    const hit = t.type === 0 ? t.closePrice >= t.tp : t.closePrice <= t.tp
    if (hit) return 'TP'
  }
  if (t.sl > 0 && t.closePrice != null) {
    const hit = t.type === 0 ? t.closePrice <= t.sl : t.closePrice >= t.sl
    if (hit) return 'SL'
  }
  return 'Qo‘lda'
}

export function useHistory(accountId?: string) {
  const cachedTrades = peekCache<Mt5ClosedTrade[]>(historyCacheKey(accountId, 300))
  const [trades, setTrades] = useState<Mt5ClosedTrade[]>(() => cachedTrades ?? [])
  const [loading, setLoading] = useState(() => !cachedTrades)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!getBackendSession()) await waitForBackendSession(30000)
      if (cancelled) return
      if (!getBackendSession()) throw new Error('Savdo tarixini ko‘rish uchun ilovani Telegram ichida (@LiderFX_bot) oching')
      return getMt5History(accountId, 300)
    }
    run()
      .then((items) => { if (!cancelled && items) { setTrades(items); setError('') } })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Tarix olinmadi') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [accountId])
  return { trades, loading, error }
}

export function ResultsPage() {
  const { trades, loading, error } = useHistory()
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return trades
    return trades.filter((t) => `${t.symbol} ${t.ticket}`.toLowerCase().includes(q))
  }, [trades, query])

  if (loading) return <div className="screen"><header className="page-head"><div><h1>Results</h1><p>Yuklanmoqda…</p></div></header><div className="dash-skeleton" /></div>
  return (
    <div className="screen">
      <header className="page-head"><div><h1>Results</h1><p>Yopilgan bitimlar tarixi</p></div></header>
      {error && <p className="mt5-error">{error}</p>}
      <div className="search-box" style={{ marginBottom: 12 }}>
        <span aria-hidden="true">⌕</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Simvol yoki ticket qidirish" />
      </div>
      {filtered.length === 0 ? (
        <div className="dash-empty"><strong>Yopilgan bitim yo‘q</strong><p>Bitim yopilgach shu yerga avtomatik chiqadi.</p></div>
      ) : (
        <div className="card dash-card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead><tr><th>Sana</th><th>Simvol</th><th>Tom</th><th>Lot</th><th>Entry → Exit</th><th>P&amp;L</th><th>Sabab</th></tr></thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={`${t.accountId}:${t.ticket}`}>
                  <td>{t.closeTime ? new Date(t.closeTime).toLocaleDateString('ru-RU') : '—'}</td>
                  <td><b>{t.symbol}</b>{t.isCopy ? ' 🤖' : ''}</td>
                  <td>{t.type === 0 ? 'BUY' : 'SELL'}</td>
                  <td>{t.volume}</td>
                  <td>{t.entry} → {t.closePrice ?? '—'}</td>
                  <td className={t.profit >= 0 ? 'up' : 'down'}><b>{t.profit >= 0 ? '+' : ''}{fmtNum(t.profit)}</b></td>
                  <td><span className={`tag ${closeCause(t) === 'SL' ? 'r' : ''}`}>{closeCause(t)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function JournalPage() {
  const { trades, loading, error } = useHistory()
  const byDay = useMemo(() => {
    const map = new Map<string, { count: number; pnl: number; items: Mt5ClosedTrade[] }>()
    for (const t of trades) {
      if (!t.closeTime) continue
      const key = new Date(t.closeTime).toISOString().slice(0, 10)
      const cur = map.get(key) || { count: 0, pnl: 0, items: [] }
      cur.count++
      cur.pnl += Number(t.profit) || 0
      cur.items.push(t)
      map.set(key, cur)
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 14)
  }, [trades])

  if (loading) return <div className="screen"><header className="page-head"><div><h1>Journal</h1><p>Yuklanmoqda…</p></div></header><div className="dash-skeleton" /></div>
  return (
    <div className="screen">
      <header className="page-head"><div><h1>Journal</h1><p>Kunlik natijalar va bitimlar</p></div></header>
      {error && <p className="mt5-error">{error}</p>}
      {byDay.length === 0 ? (
        <div className="dash-empty"><strong>Jurnal bo‘sh</strong><p>Birinchi yopilgan bitimdan keyin kunlik yozuvlar shu yerda chiqadi.</p></div>
      ) : byDay.map(([day, data]) => (
        <div className="card dash-card" key={day}>
          <div className="dash-card-head">
            <strong>{new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
            <span className={`tag ${data.pnl >= 0 ? '' : 'r'}`}>{data.pnl >= 0 ? '+' : ''}{fmtNum(data.pnl)} · {data.count} bitim</span>
          </div>
          <div className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
            {data.items.slice(0, 6).map((t) => `${t.symbol} ${t.type === 0 ? 'BUY' : 'SELL'} ${t.volume} (${t.profit >= 0 ? '+' : ''}${fmtNum(t.profit)}, ${closeCause(t)})`).join(' · ')}
            {data.items.length > 6 ? ` · +${data.items.length - 6} yana` : ''}
          </div>
        </div>
      ))}
    </div>
  )
}

export function AnalyticsPage() {
  const { trades, loading, error } = useHistory()
  const stats = useMemo(() => {
    const wins = trades.filter((t) => t.profit > 0)
    const losses = trades.filter((t) => t.profit < 0)
    const grossWin = wins.reduce((s, t) => s + t.profit, 0)
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.profit, 0))
    const chronological = [...trades].sort((a, b) => (a.closeTime || 0) - (b.closeTime || 0))
    let cum = 0
    let peak = 0
    let maxDd = 0
    for (const t of chronological) {
      cum += t.profit
      if (cum > peak) peak = cum
      maxDd = Math.max(maxDd, peak - cum)
    }
    const bySymbol = new Map<string, { count: number; pnl: number; wins: number }>()
    for (const t of trades) {
      const cur = bySymbol.get(t.symbol) || { count: 0, pnl: 0, wins: 0 }
      cur.count++
      cur.pnl += t.profit
      if (t.profit > 0) cur.wins++
      bySymbol.set(t.symbol, cur)
    }
    const byHour = new Array(24).fill(0) as number[]
    for (const t of trades) {
      if (!t.closeTime) continue
      byHour[new Date(t.closeTime).getHours()] += t.profit
    }
    const maxHourAbs = Math.max(1, ...byHour.map((v) => Math.abs(v)))
    return {
      count: trades.length,
      winRate: trades.length ? (wins.length / trades.length) * 100 : null,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : null,
      maxDd,
      net: grossWin - grossLoss,
      avg: trades.length ? (grossWin - grossLoss) / trades.length : null,
      symbols: [...bySymbol.entries()].sort((a, b) => Math.abs(b[1].pnl) - Math.abs(a[1].pnl)).slice(0, 8),
      byHour,
      maxHourAbs,
    }
  }, [trades])

  if (loading) return <div className="screen"><header className="page-head"><div><h1>Analytics</h1><p>Yuklanmoqda…</p></div></header><div className="dash-skeleton" /></div>
  return (
    <div className="screen">
      <header className="page-head"><div><h1>Analytics</h1><p>Natija va risk tahlili</p></div></header>
      {error && <p className="mt5-error">{error}</p>}
      {stats.count === 0 ? (
        <div className="dash-empty"><strong>Ma’lumot yetarli emas</strong><p>Bir nechta yopilgan bitimdan keyin tahlil shu yerda chiqadi.</p></div>
      ) : (
        <>
          <div className="dash-grid">
            <div className="dash-stat"><small>Winrate</small><strong>{stats.winRate?.toFixed(1)}%</strong></div>
            <div className="dash-stat"><small>Profit Factor</small><strong>{stats.profitFactor ? stats.profitFactor.toFixed(2) : '—'}</strong></div>
            <div className="dash-stat"><small>Maks. prosadka</small><strong className="down">{fmtNum(stats.maxDd)}</strong></div>
            <div className="dash-stat"><small>O‘rtacha bitim</small><strong className={Number(stats.avg) >= 0 ? 'up' : 'down'}>{fmtNum(stats.avg)}</strong></div>
          </div>
          <div className="card dash-card">
            <strong>Simvol bo‘yicha</strong>
            <table className="table" style={{ marginTop: 8 }}>
              <thead><tr><th>Simvol</th><th>Bitim</th><th>Winrate</th><th>P&amp;L</th></tr></thead>
              <tbody>{stats.symbols.map(([sym, v]) => <tr key={sym}><td><b>{sym}</b></td><td>{v.count}</td><td>{v.count ? ((v.wins / v.count) * 100).toFixed(0) : 0}%</td><td className={v.pnl >= 0 ? 'up' : 'down'}>{v.pnl >= 0 ? '+' : ''}{fmtNum(v.pnl)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="card dash-card">
            <strong>Soat bo‘yicha (yopilish vaqti)</strong>
            <div className="dash-hours">
              {stats.byHour.map((v, h) => (
                <div key={h} title={`${h}:00 ${fmtNum(v)}`}>
                  <div className="dash-bar vertical"><i className={v >= 0 ? 'w' : 'l'} style={{ height: `${Math.max(4, Math.abs(v) / stats.maxHourAbs * 100)}%` }} /></div>
                  <small>{String(h).padStart(2, '0')}</small>
                </div>
              ))}
            </div>
            <p className="muted">Yashil ustun — foydali soatlar, qizil — zararli. Eng kuchli soatlarni shu yerdan ko‘ring.</p>
          </div>
        </>
      )}
    </div>
  )
}

export function CalendarPage() {
  const { trades, loading, error } = useHistory()
  const [monthOffset, setMonthOffset] = useState(0)
  const base = useMemo(() => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() + monthOffset)
    return d
  }, [monthOffset])
  const byDay = useMemo(() => {
    const map = new Map<number, number>()
    for (const t of trades) {
      if (!t.closeTime) continue
      const d = new Date(t.closeTime)
      if (d.getFullYear() === base.getFullYear() && d.getMonth() === base.getMonth()) {
        map.set(d.getDate(), (map.get(daySeed(d)) || 0) + (Number(t.profit) || 0))
      }
    }
    return map
    function daySeed(d: Date) { return d.getDate() }
  }, [trades, base])
  const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate()
  const firstWeekday = (new Date(base.getFullYear(), base.getMonth(), 1).getDay() + 6) % 7
  const total = [...byDay.values()].reduce((s, v) => s + v, 0)

  if (loading) return <div className="screen"><header className="page-head"><div><h1>Calendar</h1><p>Yuklanmoqda…</p></div></header><div className="dash-skeleton" /></div>
  return (
    <div className="screen">
      <header className="page-head">
        <div><h1>Calendar</h1><p>{base.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })} · kunlik P&amp;L</p></div>
        <div className="row" style={{ width: 'auto' }}>
          <button className="btn-small outline" type="button" onClick={() => setMonthOffset((v) => v - 1)}>‹</button>
          <button className="btn-small outline" type="button" disabled={monthOffset >= 0} onClick={() => setMonthOffset((v) => v + 1)}>›</button>
        </div>
      </header>
      {error && <p className="mt5-error">{error}</p>}
      <div className="card dash-card">
        <div className="dash-calendar">
          {['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya'].map((d) => <div key={d} className="dash-cal-head">{d}</div>)}
          {Array.from({ length: firstWeekday }).map((_, i) => <div key={`empty-${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1
            const pnl = byDay.get(day)
            return (
              <div key={day} className={`dash-cal-day ${pnl == null ? '' : pnl >= 0 ? 'win' : 'loss'}`}>
                <b>{day}</b>
                <span>{pnl == null ? '—' : `${pnl >= 0 ? '+' : ''}${fmtNum(pnl)}`}</span>
              </div>
            )
          })}
        </div>
        <p className="muted" style={{ marginTop: 10 }}>Oy jami: <b className={total >= 0 ? 'up' : 'down'}>{total >= 0 ? '+' : ''}{fmtNum(total)}</b></p>
      </div>
    </div>
  )
}

const MARKET_SYMBOLS = ['EURUSD', 'GBPUSD', 'XAUUSD', 'USDJPY', 'US30', 'NAS100', 'GER40']
export function MarketPage() {
  const [rows, setRows] = useState<Array<{ symbol: string; price: number | null; changePct24h: number | null; error?: string }>>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    Promise.all(MARKET_SYMBOLS.map(async (symbol) => {
      try {
        const data = await getReadOnlyMarket('forex', symbol)
        return { symbol, price: data.price, changePct24h: data.changePct24h }
      } catch {
        return { symbol, price: null, changePct24h: null, error: '—' }
      }
    })).then((items) => { if (!cancelled) setRows(items) }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])
  return (
    <div className="screen">
      <header className="page-head"><div><h1>Market</h1><p>Jonli narxlar (demo preview)</p></div></header>
      {loading ? <div className="dash-skeleton" /> : (
        <div className="card dash-card">
          <table className="table">
            <thead><tr><th>Simvol</th><th>Narx</th><th>24s o‘zgarish</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.symbol}><td><b>{r.symbol}</b></td><td>{r.price != null ? fmtNum(r.price) : '—'}</td><td className={Number(r.changePct24h) >= 0 ? 'up' : 'down'}>{r.changePct24h != null ? `${Number(r.changePct24h) >= 0 ? '+' : ''}${Number(r.changePct24h).toFixed(2)}%` : '—'}</td></tr>)}</tbody>
          </table>
          <p className="muted" style={{ marginTop: 10 }}>Narxlar broker/bozor manbasidan. Simvol grafigi bitimni bosganda ochiladi.</p>
        </div>
      )}
    </div>
  )
}

export function AccountsPage({ onAdd }: { onAdd: () => void }) {
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => peekCache<{ accounts: Mt5Account[] }>('mt5:accounts')?.accounts ?? [])
  const [loading, setLoading] = useState(() => !peekCache('mt5:accounts'))
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!getBackendSession()) await waitForBackendSession(30000)
      if (cancelled) return
      if (!getBackendSession()) { setError('MT5 hisoblarini ko‘rish uchun ilovani Telegram ichida (@LiderFX_bot) oching'); setLoading(false); return }
      try { const d = await listMt5Accounts(); if (!cancelled) { setAccounts(d.accounts); setError('') } } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : 'Hisoblar olinmadi') }
      if (!cancelled) setLoading(false)
    }
    void run()
    return () => { cancelled = true }
  }, [])
  if (loading) return <div className="screen"><header className="page-head"><div><h1>Accounts</h1><p>Yuklanmoqda…</p></div></header><div className="dash-skeleton" /></div>
  return (
    <div className="screen">
      <header className="page-head"><div><h1>Accounts</h1><p>{accounts.length} ta MT5 hisob</p></div></header>
      {error && <p className="mt5-error">{error}</p>}
      <button type="button" className="btn-primary" style={{ marginBottom: 12 }} onClick={onAdd}>
        Rol, nusxa hajmi va risk sozlamalari
      </button>
      {error ? null : accounts.length === 0 ? (
        <div className="dash-empty">
          <strong>Hisob ulanmagan</strong>
          <p>Birinchi MT5 hisobingizni ulang.</p>
          <button type="button" className="btn-small" style={{ marginTop: 12 }} onClick={onAdd}>+ MT5 hisob ulash</button>
        </div>
      ) : accounts.map((a) => (
        <div className="card dash-card" key={a.id}>
          <div className="dash-card-head"><strong>{a.role === 'trader' ? 'Treyder' : 'Follower'} · {a.loginMasked}</strong><span className={`mt5-status ${a.status}`}>{a.status}</span></div>
          <div className="muted" style={{ marginTop: 6 }}>{a.server} · {a.accountType.toUpperCase()} · {a.currency || ''}</div>
          <div className="dash-account-nums" style={{ marginTop: 10 }}>
            <span>Balans <b>{fmtNum(a.balance)}</b></span>
            <span>Equity <b>{fmtNum(a.equity ?? a.balance)}</b></span>
            <span>Free margin <b>{fmtNum(a.freeMargin)}</b></span>
            <span>Margin level <b>{a.marginLevel != null ? `${Number(a.marginLevel).toFixed(1)}%` : '—'}</b></span>
          </div>
          {a.statusMessage && <p className="muted" style={{ marginTop: 8 }}>{a.statusMessage}</p>}
        </div>
      ))}
    </div>
  )
}

export function ComingSoonPage({ title, text }: { title: string; text: string }) {
  return (
    <div className="screen">
      <header className="page-head"><div><h1>{title}</h1><p>{text}</p></div></header>
      <div className="dash-empty"><strong>Hozircha tayyorlanmoqda</strong><p>Bu bo‘lim keyingi bosqichda haqiqiy funksiyalar bilan ochiladi. Hozir mavjud Portfolio, Dashboard va bot imkoniyatlari ishlaydi.</p></div>
    </div>
  )
}
