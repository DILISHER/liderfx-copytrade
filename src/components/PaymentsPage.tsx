import { useEffect, useRef, useState } from 'react'
import { getBackendSession, getTraderProfile, listMt5Accounts, peekMt5Accounts, peekTraderProfile, setTraderPrice, waitForBackendSession, type Mt5Account } from '../backend'

// To'lov usullari: treyder o'z obuna narxini shu yerda belgilaydi.
export function PaymentsPage() {
  const traders = (list?: Mt5Account[]) => (list ?? []).filter((a) => a.role === 'trader')
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => traders(peekMt5Accounts()))

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (!getBackendSession()) return
      const data = await listMt5Accounts().catch(() => null)
      if (data && !cancelled) setAccounts(traders(data.accounts))
    })()
    return () => { cancelled = true }
  }, [])

  return (
    <div className="screen">
      {accounts.map((a) => <PriceCard key={a.id} id={a.id} name={accounts.length > 1 ? `${a.server} · ${a.loginMasked}` : ''} />)}
      <section className="panel"><p className="st-text">To‘lov usuli tayyorlanmoqda. Ulanganda shu yerda ko‘rinadi.</p></section>
    </div>
  )
}

function PriceCard({ id, name }: { id: string; name: string }) {
  const [price, setPrice] = useState(() => String(peekTraderProfile(id)?.price || ''))
  const edited = useRef(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getTraderProfile(id)
      .then((p) => { if (!cancelled) setPrice((typed) => (edited.current ? typed : String(p.price || ''))) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [id])

  const save = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      await setTraderPrice(id, Number(price))
      setMessage('Saqlandi')
      void getTraderProfile(id).catch(() => {})
    } catch (e) { setError(e instanceof Error ? e.message : 'Bajarilmadi') }
    setBusy(false)
  }

  return (
    <section className="panel">
      <h3 className="st-title">Obuna narxi{name && <small className="label-sm"> · {name}</small>}</h3>
      <label className="cfx-field"><span>30 kun uchun, $. 0 — bepul</span><input inputMode="numeric" value={price} onChange={(e) => { edited.current = true; setPrice(e.target.value.replace(/\D/g, '')) }} placeholder="30" /></label>
      <button type="button" className="btn-primary block" disabled={busy || price === ''} onClick={() => void save()}>Narxni saqlash</button>
      {message && <p className="mt5-ok">{message}</p>}
      {error && <p className="mt5-error">{error}</p>}
    </section>
  )
}
