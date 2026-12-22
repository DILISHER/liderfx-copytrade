import { useState } from 'react'
import { listMt5Accounts, setMt5AccountSettings, setTraderPrice, type TraderProfile } from '../backend'
import { Icon } from './Icons'

// Obuna qulfi va nusxalashni boshlash; treyderning o'ziga — narx belgilash.
export function Subscribe({ p, onChanged }: { p: TraderProfile; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [price, setPrice] = useState(String(p.price || ''))

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('')
    try { await job() } catch (e) { setError(e instanceof Error ? e.message : 'Bajarilmadi') }
    setBusy(false)
  }

  const follow = () => run(async () => {
    const copiers = (await listMt5Accounts()).accounts.filter((a) => a.role === 'copier')
    if (!copiers.length) throw new Error('Avval follower hisobini ulang: Profil → Broker ulash')
    for (const a of copiers) {
      const ids = a.followTraderIds ?? []
      // Bo'sh ro'yxat — hammasini nusxalaydi, bu treyder ham ichida.
      if (ids.length && !ids.includes(p.id)) await setMt5AccountSettings(a.id, { lotMode: a.lotMode, lotValue: a.lotValue, maxLot: a.maxLot, followTraderIds: [...ids, p.id] })
    }
    setMessage('Nusxalash yoqildi. Lot sozlamalari: Portfel.')
  })

  if (p.own) {
    return (
      <div className="panel">
        <h3 className="st-title">Obuna narxi</h3>
        <label className="cfx-field"><span>30 kun uchun, $. 0 — bepul</span><input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} placeholder="30" /></label>
        <button type="button" className="btn-primary block" disabled={busy || price === ''} onClick={() => void run(async () => { await setTraderPrice(p.id, Number(price)); setMessage('Saqlandi'); onChanged() })}>Narxni saqlash</button>
        {message && <p className="mt5-ok">{message}</p>}
        {error && <p className="mt5-error">{error}</p>}
      </div>
    )
  }

  return (
    <div className="panel">
      {p.locked ? (
        <>
          <p className="st-text"><Icon name="lock" size={14} /> Username, ijtimoiy tarmoqlar va nusxalash obunadan keyin ochiladi.</p>
          <button type="button" className="btn-primary block" onClick={() => setMessage('To‘lov usuli tayyorlanmoqda. Tez orada ochiladi.')}>Obuna bo‘lish · ${p.price} / 30 kun</button>
          <button type="button" className="btn-outline block" disabled><Icon name="lock" size={15} /> Nusxalashni boshlash</button>
        </>
      ) : (
        <>
          {p.paidUntil && p.price ? <p className="st-text">Obuna {new Date(p.paidUntil).toLocaleDateString('ru-RU')} gacha faol.</p> : null}
          <button type="button" className="btn-primary block" disabled={busy} onClick={() => void follow()}>Nusxalashni boshlash</button>
        </>
      )}
      {message && <p className="mt5-ok">{message}</p>}
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
