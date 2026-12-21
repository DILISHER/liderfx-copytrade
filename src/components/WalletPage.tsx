import { useEffect, useMemo, useState } from 'react'
import { getBackendSession, listMt5Accounts, peekCache, normalizeBalance, waitForBackendSession, type Mt5Account } from '../backend'
import { money } from '../utils/format'

// Hamyon = ulangan MT5 hisoblarining balansi. Pul ilovada emas, brokerda turadi:
// depozit va yechish faqat broker kabinetida. Ilova hech qachon pul yechish huquqini so'ramaydi.

const usd = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`

const STATUS: Record<Mt5Account['status'], { label: string; cls: string }> = {
  deployed: { label: 'Ishlayapti', cls: 'ok' },
  pending: { label: 'Kutilmoqda', cls: 'warn' },
  error: { label: 'Xato', cls: 'live' },
  stopped: { label: 'To‘xtatilgan', cls: '' },
}

export function WalletPage({ onLinkAccount }: { onLinkAccount: () => void }) {
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => peekCache<{ accounts: Mt5Account[] }>('mt5:accounts')?.accounts ?? [])
  const [loading, setLoading] = useState(() => !peekCache('mt5:accounts'))
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!getBackendSession()) await waitForBackendSession(20000)
      if (!getBackendSession()) throw new Error('Balansni ko‘rish uchun ilovani Telegram ichida oching')
      return listMt5Accounts()
    }
    run()
      .then((res) => { if (!cancelled) { setAccounts(res.accounts); setError('') } })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Hisoblar olinmadi') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const copiers = useMemo(() => accounts.filter((a) => a.role === 'copier'), [accounts])
  const totals = useMemo(() => {
    let balance = 0, equity = 0, profit = 0, free = 0
    for (const a of copiers) {
      const b = normalizeBalance(a.balance, a.currency)
      const e = normalizeBalance(a.equity ?? a.balance, a.currency)
      if (Number.isFinite(b)) balance += b
      if (Number.isFinite(e)) equity += e
      const p = normalizeBalance(a.profit ?? 0, a.currency)
      if (Number.isFinite(p)) profit += p
      const f = normalizeBalance(a.freeMargin ?? a.equity ?? a.balance, a.currency)
      if (Number.isFinite(f)) free += f
    }
    return { balance, equity, profit, free }
  }, [copiers])

  return (
    <div className="screen">
      <header className="page-head"><div><h1>Hamyon</h1><p>Ulangan MT5 hisoblaringiz balansi</p></div></header>

      <section className="panel">
        <div className="label-sm">Jami equity (USD)</div>
        <div className="big-num">{loading ? '…' : usd(totals.equity)}</div>
        <div className={`label-sm ${totals.profit >= 0 ? 'up' : 'down'}`} style={{ marginTop: 4 }}>
          Ochiq P&amp;L: {loading ? '…' : signed(totals.profit)}
        </div>
        <div className="pf-stats">
          <div><small>Balans</small><b>{loading ? '…' : usd(totals.balance)}</b></div>
          <div><small>Bo‘sh marja</small><b>{loading ? '…' : usd(totals.free)}</b></div>
          <div><small>Hisoblar</small><b>{loading ? '…' : copiers.length}</b></div>
        </div>
      </section>

      <div className="note info">
        <span>ℹ️</span>
        <span>Pul ilovada saqlanmaydi — u brokerdagi hisobingizda turadi. Depozit va yechishni broker kabinetida qiling. CopyFX pul yechish huquqini hech qachon so‘ramaydi.</span>
      </div>

      {error && <p className="mt5-error">{error}</p>}

      <section className="panel">
        <div className="panel-head">
          <h3>Copy hisoblar</h3>
          <button type="button" className="btn-small" onClick={onLinkAccount}>+ Ulash</button>
        </div>
        {loading && <div className="dash-skeleton" style={{ height: 90 }} />}
        {!loading && copiers.length === 0 && !error && (
          <div className="dash-empty"><strong>Hali hisob ulanmagan</strong><p>MT5 hisobingizni ulang — balans va equity shu yerda ko‘rinadi.</p></div>
        )}
        {copiers.map((a) => {
          const st = STATUS[a.status]
          return (
            <div className="acct-card" key={a.id}>
              <div className="acct-card-top">
                <strong>{a.loginMasked}</strong>
                <span className="row-gap" style={{ flex: '0 0 auto' }}>
                  <span className={`badge ${a.accountType === 'demo' ? '' : 'live'}`}>{a.accountType}</span>
                  <span className={`badge ${st.cls}`}>{a.paused ? 'Pauza' : st.label}</span>
                </span>
              </div>
              <div className="label-sm">{a.server}{a.currency ? ` · ${a.currency}` : ''}</div>
              <div className="kv"><span>Balans</span><b>{usd(normalizeBalance(a.balance, a.currency))}</b></div>
              <div className="kv"><span>Equity</span><b>{usd(normalizeBalance(a.equity ?? a.balance, a.currency))}</b></div>
              {a.profit != null && (
                <div className="kv"><span>Ochiq P&amp;L</span><b className={a.profit >= 0 ? 'up' : 'down'}>{signed(normalizeBalance(a.profit, a.currency))}</b></div>
              )}
              {a.marginLevel != null && <div className="kv"><span>Marja darajasi</span><b>{money(a.marginLevel, 0)}%</b></div>}
            </div>
          )
        })}
      </section>

      <section className="panel">
        <h3>Hisobni qanday to‘ldiraman?</h3>
        <ol className="steps">
          <li>Broker kabinetiga kiring (masalan, Exness, RoboForex).</li>
          <li>“Depozit” bo‘limida MT5 hisobingizni tanlang.</li>
          <li>To‘lovdan so‘ng balans bu yerda 15–30 soniyada yangilanadi.</li>
        </ol>
      </section>

      <p className="label-sm" style={{ textAlign: 'center', lineHeight: 1.5 }}>
        Forex savdosi yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi.
      </p>
    </div>
  )
}
