import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, getReadOnlyMarket, listMt5Accounts, normalizeBalance, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade } from '../backend'
import { money } from '../utils/format'
import { InfoTip } from './InfoTip'
import { Sparkline } from './Sparkline'
import { TradeCard, type TradeView } from './TradeCard'
import { noteKey, useTradeNotes } from '../utils/tradeNotes'
import { useChatCounts } from '../utils/tradeChat'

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
  const [trades, setTrades] = useState<Mt5ClosedTrade[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!getBackendSession()) await waitForBackendSession(30000)
      if (cancelled) return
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

// ===== Umumiy yordamchilar: hisoblar, bitimlarni yagona ko'rinishga keltirish =====

export function useAccounts() {
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!getBackendSession()) await waitForBackendSession(30000)
      if (cancelled || !getBackendSession()) return
      try { const d = await listMt5Accounts(); if (!cancelled) setAccounts(d.accounts) } catch { /* ignore */ }
    }
    void run()
    return () => { cancelled = true }
  }, [])
  return accounts
}

type Rec = { view: TradeView; pnl: number; time: number }

function closedRecs(trades: Mt5ClosedTrade[], accounts: Mt5Account[]): Rec[] {
  const byId = new Map(accounts.map((a) => [a.id, a]))
  return trades.map((t) => {
    const acc = t.accountId ? byId.get(t.accountId) : undefined
    const pnl = normalizeBalance(Number(t.profit) || 0, acc?.currency ?? null)
    return {
      pnl: Number.isFinite(pnl) ? pnl : 0,
      time: t.closeTime ?? 0,
      view: {
        key: noteKey(t.accountId, t.ticket), open: false, symbol: t.symbol, buy: t.type === 0, volume: t.volume,
        entry: t.entry, exit: t.closePrice, profit: Number.isFinite(pnl) ? pnl : 0, role: acc?.role ?? null,
        account: acc ? `${acc.loginMasked} · ${acc.server}` : '—', isCopy: t.isCopy, ticket: t.ticket,
        openedAt: t.openedAt, closedAt: t.closeTime, sl: t.sl, tp: t.tp, cause: closeCause(t),
      },
    }
  }).sort((a, b) => b.time - a.time)
}

function openRecs(accounts: Mt5Account[]): Rec[] {
  const out: Rec[] = []
  for (const acc of accounts) {
    for (const p of acc.positions ?? []) {
      const pnl = normalizeBalance(Number(p.profit) || 0, acc.currency)
      const isCopy = p.magic === 770077 || String(p.comment || '').startsWith('LF:')
      out.push({
        pnl: Number.isFinite(pnl) ? pnl : 0, time: 0,
        view: {
          key: noteKey(acc.id, p.ticket), open: true, symbol: p.symbol, buy: p.type === 0, volume: p.volume,
          entry: p.price_open, exit: p.price_current, profit: Number.isFinite(pnl) ? pnl : 0, role: acc.role,
          account: `${acc.loginMasked} · ${acc.server}`, isCopy, ticket: p.ticket, sl: p.sl, tp: p.tp,
        },
      })
    }
  }
  return out
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const dayLabel = (day: string) => { const [y, m, d] = day.split('-').map(Number); return `${d}-${MONTHS[m - 1]}, ${y}` }
const signedUsd = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const dayKey = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function PageLoading() {
  return <div className="screen"><div className="dash-skeleton" style={{ height: 140 }} /><div className="dash-skeleton" style={{ height: 140, marginTop: 12 }} /></div>
}

// ===== Pozitsiyalar va tarix =====
export function ResultsPage() {
  const { trades, loading, error } = useHistory()
  const accounts = useAccounts()
  const { notes, save } = useTradeNotes()
  const chats = useChatCounts()
  const [tab, setTab] = useState<'open' | 'closed'>('closed')
  const [filter, setFilter] = useState<'all' | 'win' | 'loss'>('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)

  const closed = useMemo(() => closedRecs(trades, accounts), [trades, accounts])
  const opened = useMemo(() => openRecs(accounts), [accounts])
  const net = closed.reduce((s, r) => s + r.pnl, 0)
  const wins = closed.filter((r) => r.pnl > 0).length
  const openPnl = opened.reduce((s, r) => s + r.pnl, 0)

  const list = useMemo(() => {
    const src = tab === 'open' ? opened : closed
    const q = query.trim().toLowerCase()
    return src.filter((r) => {
      if (tab === 'closed' && filter === 'win' && r.pnl <= 0) return false
      if (tab === 'closed' && filter === 'loss' && r.pnl >= 0) return false
      if (q && !`${r.view.symbol} ${r.view.ticket}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [tab, filter, query, opened, closed])

  if (loading) return <PageLoading />
  return (
    <div className="screen">
      <div className="stats-strip" style={{ marginTop: 0 }}>
        <div><small>Yopilgan</small><strong>{closed.length}</strong></div>
        <div><small>Jami natija</small><strong className={net >= 0 ? 'up' : 'down'}>{closed.length ? signedUsd(net) : '—'}</strong></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><strong>{closed.length ? `${Math.round((wins / closed.length) * 100)}%` : '—'}</strong></div>
      </div>

      <div className="seg" role="tablist" aria-label="Bitimlar">
        <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'active' : ''} onClick={() => setTab('open')}>Ochiq ({opened.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'closed'} className={tab === 'closed' ? 'active' : ''} onClick={() => setTab('closed')}>Yopilgan ({closed.length})</button>
      </div>

      {error && <p className="mt5-error">{error}</p>}

      <div className="tp-tools">
        <div className="search-box">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Simvol yoki ticket" />
        </div>
        {tab === 'closed' && (
          <div className="chips-row">
            {([['all', 'Hammasi'], ['win', 'Foydali'], ['loss', 'Zararli']] as const).map(([id, label]) => (
              <button key={id} type="button" className={`chip ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
        )}
      </div>

      {tab === 'open' && opened.length > 0 && (
        <p className="tp-sum">Joriy natija: <b className={openPnl >= 0 ? 'up' : 'down'}>{signedUsd(openPnl)}</b></p>
      )}

      {list.length === 0 ? (
        <div className="dash-empty">
          <strong>{tab === 'open' ? 'Ochiq bitim yo‘q' : 'Yopilgan bitim yo‘q'}</strong>
          <p>{tab === 'open' ? 'Ochiq pozitsiyalar shu yerda ko‘rinadi.' : 'Bitim yopilgach shu yerga avtomatik chiqadi.'}</p>
        </div>
      ) : (
        <>
          {list.slice(0, limit).map((r) => <TradeCard key={r.view.key} t={r.view} note={notes[r.view.key]} chats={chats[r.view.key]} onSave={save} />)}
          {list.length > limit && <button type="button" className="btn-outline block" onClick={() => setLimit((v) => v + 30)}>Yana ko‘rsatish ({list.length - limit})</button>}
        </>
      )}
    </div>
  )
}

// ===== Jurnal: ochiq va yopiq bitimlar kunlar bo'yicha, har biriga izoh =====
export function JournalPage() {
  const { trades, loading, error } = useHistory()
  const accounts = useAccounts()
  const { notes, save } = useTradeNotes()
  const chats = useChatCounts()
  const [onlyNoted, setOnlyNoted] = useState(false)
  const [days, setDays] = useState(7)

  const opened = useMemo(() => openRecs(accounts), [accounts])
  const closed = useMemo(() => closedRecs(trades, accounts), [trades, accounts])
  const noteCount = Object.keys(notes).length

  const groups = useMemo(() => {
    const map = new Map<string, { pnl: number; items: Rec[] }>()
    for (const r of closed) {
      if (!r.time) continue
      if (onlyNoted && !notes[r.view.key] && !chats[r.view.key]) continue
      const k = dayKey(r.time)
      const cur = map.get(k) || { pnl: 0, items: [] }
      cur.pnl += r.pnl
      cur.items.push(r)
      map.set(k, cur)
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [closed, notes, chats, onlyNoted])
  const openShown = onlyNoted ? opened.filter((r) => notes[r.view.key] || chats[r.view.key]) : opened

  if (loading) return <PageLoading />
  return (
    <div className="screen">
      <section className="panel">
        <h3 className="cfx-h">Savdo jurnali<InfoTip term="journal" /></h3>
        <p className="cfx-sub">Ochiq bitimda treyder bilan yozishasiz. Yopilgan bitimga faqat o‘zingizga ko‘rinadigan izoh yozasiz.</p>
        <div className="pf-stats">
          <div><small>Ochiq</small><b>{opened.length}</b></div>
          <div><small>Yopilgan</small><b>{closed.length}</b></div>
          <div><small>Izohlar</small><b>{noteCount}</b></div>
        </div>
      </section>

      <div className="seg" role="tablist" aria-label="Filtr">
        <button type="button" role="tab" aria-selected={!onlyNoted} className={!onlyNoted ? 'active' : ''} onClick={() => setOnlyNoted(false)}>Hammasi</button>
        <button type="button" role="tab" aria-selected={onlyNoted} className={onlyNoted ? 'active' : ''} onClick={() => setOnlyNoted(true)}>Izohlilar</button>
      </div>

      {error && <p className="mt5-error">{error}</p>}

      {openShown.length > 0 && (
        <>
          <div className="section-head"><h3>Hozir ochiq ({openShown.length})</h3></div>
          {openShown.map((r) => <TradeCard key={r.view.key} t={r.view} note={notes[r.view.key]} chats={chats[r.view.key]} onSave={save} />)}
        </>
      )}

      {groups.length === 0 && openShown.length === 0 ? (
        <div className="dash-empty">
          <strong>{onlyNoted ? 'Izohli bitim yo‘q' : 'Jurnal bo‘sh'}</strong>
          <p>{onlyNoted ? 'Bitimni bosib izoh yozing, u shu yerda chiqadi.' : 'Bitimlar ochilgach va yopilgach shu yerda kunlar bo‘yicha chiqadi.'}</p>
        </div>
      ) : groups.slice(0, days).map(([day, g]) => (
        <section key={day}>
          <div className="section-head">
            <h3>{dayLabel(day)}</h3>
            <span className={`pill ${g.pnl >= 0 ? 'up' : 'down'}`}>{signedUsd(g.pnl)} · {g.items.length} bitim</span>
          </div>
          {g.items.map((r) => <TradeCard key={r.view.key} t={r.view} note={notes[r.view.key]} chats={chats[r.view.key]} onSave={save} />)}
        </section>
      ))}
      {groups.length > days && <button type="button" className="btn-outline block" onClick={() => setDays((v) => v + 7)}>Oldingi kunlar ({groups.length - days})</button>}
    </div>
  )
}

// ===== Statistika =====
export function AnalyticsPage() {
  const { trades, loading, error } = useHistory()
  const accounts = useAccounts()
  const [period, setPeriod] = useState<7 | 30 | 0>(30)

  const stats = useMemo(() => {
    const cutoff = period ? Date.now() - period * 86400000 : 0
    const recs = closedRecs(trades, accounts).filter((r) => r.time >= cutoff)
    const wins = recs.filter((r) => r.pnl > 0)
    const losses = recs.filter((r) => r.pnl < 0)
    const grossWin = wins.reduce((s, r) => s + r.pnl, 0)
    const grossLoss = Math.abs(losses.reduce((s, r) => s + r.pnl, 0))
    const chrono = [...recs].sort((a, b) => a.time - b.time)
    const curve = [0]
    let cum = 0, peak = 0, maxDd = 0
    for (const r of chrono) {
      cum += r.pnl
      curve.push(cum)
      if (cum > peak) peak = cum
      maxDd = Math.max(maxDd, peak - cum)
    }
    const bySymbol = new Map<string, { count: number; pnl: number; wins: number }>()
    for (const r of recs) {
      const cur = bySymbol.get(r.view.symbol) || { count: 0, pnl: 0, wins: 0 }
      cur.count++; cur.pnl += r.pnl; if (r.pnl > 0) cur.wins++
      bySymbol.set(r.view.symbol, cur)
    }
    const byHour = new Array(24).fill(0) as number[]
    for (const r of recs) if (r.time) byHour[new Date(r.time).getHours()] += r.pnl
    const symbols = [...bySymbol.entries()].sort((a, b) => Math.abs(b[1].pnl) - Math.abs(a[1].pnl)).slice(0, 8)
    return {
      count: recs.length, curve, net: cum, maxDd, byHour,
      winRate: recs.length ? (wins.length / recs.length) * 100 : null,
      pf: grossLoss > 0 ? grossWin / grossLoss : null,
      avg: recs.length ? cum / recs.length : null,
      best: recs.length ? Math.max(...recs.map((r) => r.pnl)) : null,
      worst: recs.length ? Math.min(...recs.map((r) => r.pnl)) : null,
      buys: recs.filter((r) => r.view.buy).length,
      symbols, maxSym: Math.max(1, ...symbols.map(([, v]) => Math.abs(v.pnl))),
      maxHour: Math.max(1, ...byHour.map((v) => Math.abs(v))),
    }
  }, [trades, accounts, period])

  if (loading) return <PageLoading />
  return (
    <div className="screen">
      <div className="seg" role="tablist" aria-label="Davr">
        {([[7, '7 kun'], [30, '30 kun'], [0, 'Hammasi']] as const).map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={period === v} className={period === v ? 'active' : ''} onClick={() => setPeriod(v)}>{label}</button>
        ))}
      </div>
      {error && <p className="mt5-error">{error}</p>}

      {stats.count === 0 ? (
        <div className="dash-empty"><strong>Ma’lumot yetarli emas</strong><p>Tanlangan davrda yopilgan bitim yo‘q. Bir nechta bitimdan keyin tahlil shu yerda chiqadi.</p></div>
      ) : (
        <>
          <section className="panel">
            <div className="label-sm">Jami natija<InfoTip term="curve" /></div>
            <div className={`big-num ${stats.net >= 0 ? 'up' : 'down'}`}>{signedUsd(stats.net)}</div>
            <span className="label-sm">{stats.count} ta yopilgan bitim</span>
            {stats.curve.length > 2 && <div style={{ marginTop: 10 }}><Sparkline values={stats.curve} positive={stats.net >= 0} id="an-curve" height={90} /></div>}
          </section>

          <div className="stats-strip">
            <div><small>G‘alaba<InfoTip term="win" /></small><strong>{stats.winRate?.toFixed(0)}%</strong></div>
            <div><small>Profit Factor<InfoTip term="pf" /></small><strong>{stats.pf ? stats.pf.toFixed(2) : '—'}</strong></div>
            <div><small>Maks. pasayish<InfoTip term="drawdown" /></small><strong className="down">{stats.maxDd ? `−$${money(stats.maxDd, 2)}` : '—'}</strong></div>
          </div>
          <div className="stats-strip">
            <div><small>O‘rtacha<InfoTip term="avgtrade" /></small><strong className={Number(stats.avg) >= 0 ? 'up' : 'down'}>{stats.avg == null ? '—' : signedUsd(stats.avg)}</strong></div>
            <div><small>Eng yaxshi</small><strong className="up">{stats.best == null ? '—' : signedUsd(stats.best)}</strong></div>
            <div><small>Eng yomon</small><strong className="down">{stats.worst == null ? '—' : signedUsd(stats.worst)}</strong></div>
          </div>

          <section className="panel">
            <h3 className="cfx-h">Simvol bo‘yicha</h3>
            {stats.symbols.map(([sym, v]) => (
              <div className="sym-row" key={sym}>
                <div className="sym-top">
                  <strong>{sym}</strong>
                  <small>{v.count} bitim · {v.count ? Math.round((v.wins / v.count) * 100) : 0}% g‘alaba</small>
                  <b className={v.pnl >= 0 ? 'up' : 'down'}>{signedUsd(v.pnl)}</b>
                </div>
                <div className="sym-bar"><i className={v.pnl >= 0 ? 'w' : 'l'} style={{ width: `${Math.max(4, (Math.abs(v.pnl) / stats.maxSym) * 100)}%` }} /></div>
              </div>
            ))}
          </section>

          <section className="panel">
            <h3 className="cfx-h">Soat bo‘yicha (yopilish vaqti)</h3>
            <div className="dash-hours">
              {stats.byHour.map((v, h) => (
                <div key={h} title={`${h}:00 ${fmtNum(v)}`}>
                  <div className="dash-bar vertical"><i className={v >= 0 ? 'w' : 'l'} style={{ height: `${v === 0 ? 0 : Math.max(6, (Math.abs(v) / stats.maxHour) * 100)}%` }} /></div>
                  <small>{String(h).padStart(2, '0')}</small>
                </div>
              ))}
            </div>
            <p className="cfx-hint">Yashil ustun: foydali soatlar, qizil: zararli soatlar.</p>
          </section>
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

export function ComingSoonPage({ title, text }: { title: string; text: string }) {
  return (
    <div className="screen">
      <header className="page-head"><div><h1>{title}</h1><p>{text}</p></div></header>
      <div className="dash-empty"><strong>Hozircha tayyorlanmoqda</strong><p>Bu bo‘lim keyingi bosqichda haqiqiy funksiyalar bilan ochiladi. Hozir mavjud Portfolio, Dashboard va bot imkoniyatlari ishlaydi.</p></div>
    </div>
  )
}
