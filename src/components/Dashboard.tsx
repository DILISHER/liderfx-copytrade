import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, getMt5History, getTraderProfile, listMt5Accounts, listPublicTraders, peekMt5Accounts, peekMt5History, peekPublicTraders, peekTraderProfile, normalizeBalance, waitForBackendSession, type Mt5Account, type Mt5ClosedTrade, type PublicTrader, type TraderProfile } from '../backend'
import { money } from '../utils/format'
import { InfoTip } from './InfoTip'
import { CapitalCard } from './CapitalCard'
import { QuoteTicker } from './QuoteTicker'
import { RealCard } from './RealTrader'
import { TraderRow } from './TraderCard'
import { LiveChart } from './LiveChart'
import type { Trader } from '../types'

// CopyFX "Asosiy" ekrani. Ma'lumot: ulangan MT5 hisoblari va yopilgan bitimlar tarixi (backend).
// Hamma summalar USD ga keltiriladi (cent hisoblar ham), Hamyon sahifasi bilan bir xil.

const signedUsd = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

type Status = 'loading' | 'ready' | 'no-session'

export function Dashboard({
  traders, onOpenTrader, onSeeAllTraders, onOpenPortfolio,
}: {
  traders: Trader[]
  onOpenTrader: (t: Trader) => void
  onSeeAllTraders: () => void
  onOpenPortfolio: () => void
}) {
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => peekMt5Accounts() ?? [])
  const [history, setHistory] = useState<Mt5ClosedTrade[]>(() => peekMt5History() ?? [])
  const [status, setStatus] = useState<Status>(() => (peekMt5Accounts() ? 'ready' : 'loading'))
  // false — ekrandagi raqamlar oxirgi saqlangani, serverdan hali yangilanmagan.
  const [fresh, setFresh] = useState(false)
  const [error, setError] = useState('')
  const [directory, setDirectory] = useState<PublicTrader[]>(() => peekPublicTraders() ?? [])
  const [openKey, setOpenKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listPublicTraders().then((items) => { if (!cancelled) setDirectory(items) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  // Nusxalanayotgan treyderlarning kartadagi ko‘rsatkichlari.
  const [profiles, setProfiles] = useState<Record<string, TraderProfile>>(() => Object.fromEntries(
    (peekMt5Accounts() ?? []).flatMap((a) => a.followTraderIds ?? []).flatMap((id) => { const p = peekTraderProfile(id); return p ? [[id, p]] : [] }),
  ))
  const followedKey = [...new Set(accounts.filter((a) => a.role === 'copier').flatMap((a) => a.followTraderIds ?? []))].sort().join(',')
  useEffect(() => {
    let cancelled = false
    for (const id of followedKey.split(',').filter(Boolean)) {
      getTraderProfile(id).then((p) => { if (!cancelled) setProfiles((x) => ({ ...x, [id]: p })) }).catch(() => {})
    }
    return () => { cancelled = true }
  }, [followedKey])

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
          getMt5History(undefined, 500).catch(() => [] as Mt5ClosedTrade[]),
        ])
        if (cancelled) return
        setAccounts(acc.accounts)
        setFresh(true)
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

  const closedPoints = useMemo(() => {
    const byAcc = new Map(accounts.map((a) => [a.id, a.currency]))
    return history
      .filter((t) => t.accountId && byAcc.has(t.accountId))
      .map((t) => {
        const raw = Number(t.closeTime ?? 0)
        return { time: raw < 1e12 ? raw * 1000 : raw, profit: normalizeBalance(num(t.profit), byAcc.get(t.accountId!) ?? null) || 0 }
      })
  }, [accounts, history])

  // Nusxa qabul qiluvchi hisoblar va ular tanlagan treyderlar.
  // Treyder tanlamagan hisob asosiyda ko‘rsatilmaydi — tanlash Treyderlar bo‘limida.
  const copiers = accounts.filter((x) => x.role === 'copier' && (x.followTraderIds?.length ?? 0) > 0)
  const publicOf = (id: string): PublicTrader => {
    const pub = directory.find((t) => t.id === id)
    if (pub) return pub
    const own = accounts.find((x) => x.id === id)
    return {
      id, loginMasked: own?.loginMasked ?? '', server: own?.server ?? '', accountType: own?.accountType ?? 'demo',
      balance: null, currency: null, status: own?.status ?? '', ownerName: profiles[id]?.name ?? 'Treyder', own: Boolean(own),
    }
  }

  const topTraders = useMemo(() => [...traders].sort((a, b) => b.roi30d - a.roi30d).slice(0, 3), [traders])
  const loading = status === 'loading'

  return (
    <div className="screen">
      {error && <p className="mt5-error">{error}</p>}

      <QuoteTicker />
      <CapitalCard equity={totals.balance == null ? null : totals.equity} balance={totals.balance} free={totals.free} trades={closedPoints} loading={loading} updating={!fresh && !loading && accounts.length > 0} />

      <div className="stats3 two">
        <div><small>Ochiq P&amp;L<InfoTip term="openpl" /></small><b className={totals.open >= 0 ? 'up' : 'down'}>{loading ? '…' : signedUsd(totals.open)}</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{closed.winRate == null ? '—' : `${closed.winRate}%`}</b></div>
      </div>

      {copiers.length > 0 && (
        <div className="section-head"><h3>Nusxalanayotgan treyderlar</h3></div>
      )}
      {copiers.map((a) => {
        const ids = a.followTraderIds ?? []
        const positions = a.positions ?? []
        return (
          <section className="home-follow" key={a.id}>
            {ids.map((id) => <RealCard key={id} t={publicOf(id)} p={profiles[id]} onOpen={onSeeAllTraders} noButton />)}
              <div className="home-cap">
                <span>Ochiq bitimlar{fresh || positions.length ? ` (${positions.length})` : ''} · {a.loginMasked}</span>
                <span className={`badge ${a.paused ? '' : a.status === 'deployed' ? 'ok' : 'warn'}`}>
                  {a.paused ? 'Pauza' : a.status === 'deployed' ? 'Faol' : 'Kutilmoqda'}
                </span>
              </div>
              {positions.length === 0 && <p className="label-sm home-empty">{fresh ? 'Hozir ochiq bitim yo‘q.' : 'Bitimlar yangilanmoqda…'}</p>}
              {positions.map((pos) => {
                const buy = pos.type === 0
                const pnl = normalizeBalance(num(pos.profit), a.currency) || 0
                const key = `${a.id}:${pos.ticket}`
                const copy = pos.magic === 770077 || String(pos.comment || '').startsWith('LF:')
                return (
                  <div className={`tcard ${openKey === key ? 'on' : ''}`} key={key}>
                    <button type="button" className="tcard-main" aria-expanded={openKey === key} onClick={() => setOpenKey((k) => (k === key ? null : key))}>
                      <span className={`pos-side ${buy ? 'buy' : 'sell'}`}>{buy ? 'BUY' : 'SELL'}</span>
                      <div className="tcard-id">
                        <strong>{pos.symbol}{copy && <em className="tcard-role copier">Nusxalovchi</em>}</strong>
                        <small>{pos.volume} lot · {pos.price_open} → {pos.price_current}</small>
                      </div>
                      <div className="tcard-pnl">
                        <strong className={pnl >= 0 ? 'up' : 'down'}>{pnl >= 0 ? '+' : '−'}{money(Math.abs(pnl), 2)}</strong>
                        <small>Ochiq</small>
                      </div>
                    </button>
                    {openKey === key && <LiveChart accountId={a.id} ticket={pos.ticket} />}
                  </div>
                )
              })}
              <div className="home-foot">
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

    </div>
  )
}
