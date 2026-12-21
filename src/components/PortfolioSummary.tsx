import { useMemo } from 'react'
import { normalizeBalance, type Mt5Account } from '../backend'
import { money } from '../utils/format'
import { useHistory } from './TradingPages'

// Portfel tepasi (CopyFX prototipi): Jami foyda, aktivlar taqsimoti, faol nusxalar, oxirgi bitimlar.
// Hammasi haqiqiy MT5 ma'lumotidan: ochiq pozitsiyalar va yopilgan bitimlar tarixi.

const COLORS = ['var(--accent)', 'var(--accent-soft)', '#4a5568', '#2fbf86', '#e0a526']
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const pretty = (s: string) => (/^[A-Z]{6}$/.test(s) ? `${s.slice(0, 3)}/${s.slice(3)}` : s)
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export function PortfolioSummary({ accounts, onManage }: { accounts: Mt5Account[]; onManage: () => void }) {
  const { trades } = useHistory()
  const ids = useMemo(() => new Set(accounts.map((a) => a.id)), [accounts])
  const cur = useMemo(() => new Map(accounts.map((a) => [a.id, a.currency])), [accounts])

  const mine = useMemo(
    () => trades.filter((t) => t.accountId && ids.has(t.accountId)).sort((a, b) => (b.closeTime ?? 0) - (a.closeTime ?? 0)),
    [trades, ids],
  )
  const closedPnl = mine.reduce((s, t) => s + (normalizeBalance(num(t.profit), cur.get(t.accountId!) ?? null) || 0), 0)
  const openPnl = accounts.reduce((s, a) => s + (normalizeBalance(num(a.profit), a.currency) || 0), 0)
  const total = closedPnl + openPnl

  // Taqsimot: ochiq pozitsiyalar hajmi bo'yicha; ochiq bo'lmasa — yopilgan bitimlar hajmi.
  const alloc = useMemo(() => {
    const m = new Map<string, number>()
    const open = accounts.flatMap((a) => a.positions ?? [])
    const src = open.length ? open.map((p) => [p.symbol, num(p.volume)] as const) : mine.map((t) => [t.symbol, num(t.volume)] as const)
    for (const [s, v] of src) m.set(s, (m.get(s) ?? 0) + v)
    const sum = [...m.values()].reduce((a, b) => a + b, 0)
    if (!sum) return []
    const rows = [...m.entries()].sort((a, b) => b[1] - a[1])
    const top = rows.slice(0, 3).map(([s, v]) => ({ s: pretty(s), p: Math.round((v / sum) * 100) }))
    const rest = 100 - top.reduce((a, r) => a + r.p, 0)
    if (rows.length > 3 && rest > 0) top.push({ s: 'Boshqa', p: rest })
    return top
  }, [accounts, mine])

  const copiers = accounts.filter((a) => a.role === 'copier')

  let offset = 25
  return (
    <>
      <div className="lb">Jami foyda</div>
      <div className={`bal ${total >= 0 ? 'up' : 'down'}`}>{signed(total)}</div>
      <div className="label-sm" style={{ marginBottom: 12 }}>Yopilgan {signed(closedPnl)} · ochiq {signed(openPnl)}</div>

      {alloc.length > 0 && (
        <section className="panel donut-panel">
          <svg viewBox="0 0 42 42" width="96" height="96" className="donut" aria-hidden="true">
            <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="5" />
            {alloc.map((r, i) => {
              const el = <circle key={r.s} className="donut-arc" cx="21" cy="21" r="15.9" fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="5" strokeDasharray={`${r.p} ${100 - r.p}`} strokeDashoffset={offset} />
              offset -= r.p
              return el
            })}
          </svg>
          <div className="donut-legend">
            {alloc.map((r, i) => (
              <div key={r.s}><i style={{ background: COLORS[i % COLORS.length] }} />{r.s} {r.p}%</div>
            ))}
          </div>
        </section>
      )}

      {copiers.length > 0 && (
        <>
          <div className="section-head"><h3>Faol nusxalar</h3></div>
          <section className="panel flush">
            {copiers.map((a) => {
              const p = normalizeBalance(num(a.profit), a.currency) || 0
              const n = a.followTraderIds?.length ?? 0
              return (
                <div className="cfx-trade" key={a.id}>
                  <div>
                    <strong>{a.loginMasked}</strong>
                    <small>{a.paused ? 'Pauzada' : n ? `${n} treyder` : 'Treyder tanlanmagan'} · {a.lotMode === 'fixed' ? `${a.lotValue} lot` : a.lotMode === 'percent' ? `${a.lotValue}%` : 'Proportsional'}</small>
                  </div>
                  <strong className={p >= 0 ? 'up' : 'down'}>{signed(p)}</strong>
                  <button type="button" className="btn-chip" onClick={onManage}>Boshqarish</button>
                </div>
              )
            })}
          </section>
        </>
      )}

      {mine.length > 0 && (
        <>
          <div className="section-head"><h3>Oxirgi bitimlar</h3></div>
          <section className="panel flush">
            {mine.slice(0, 3).map((t) => {
              const p = normalizeBalance(num(t.profit), cur.get(t.accountId!) ?? null) || 0
              return (
                <div className="cfx-trade" key={`${t.accountId}:${t.ticket}`}>
                  <div>
                    <strong>{pretty(t.symbol)} · {t.type === 0 ? 'BUY' : 'SELL'}</strong>
                    <small>{t.volume} lot{t.closeTime ? ` · ${hhmm(t.closeTime)}` : ''}</small>
                  </div>
                  <strong className={p >= 0 ? 'up' : 'down'}>{signed(p)}</strong>
                </div>
              )
            })}
          </section>
        </>
      )}
    </>
  )
}
