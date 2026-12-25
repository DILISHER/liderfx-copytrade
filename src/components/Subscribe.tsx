import { useEffect, useState } from 'react'
import { listMt5Accounts, setMt5AccountSettings, type TraderProfile } from '../backend'
import { Icon } from './Icons'

// Obuna qulfi va nusxalashni boshlash. Treyder o'z narxini To'lov usullarida belgilaydi.
export function Subscribe({ p }: { p: TraderProfile }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [chosen, setChosen] = useState(false)
  const [freeLogins, setFreeLogins] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    listMt5Accounts()
      .then((data) => {
        const copiers = data.accounts.filter((a) => a.role === 'copier')
        const free = copiers.filter((a) => !a.followTraderIds?.length)
        setFreeLogins(free.map((a) => a.loginMasked))
        // Keyin ulangan (treyderi yo'q) hisob bo'lsa tugma ochiq qoladi.
        setChosen(!free.length && copiers.some((a) => a.followTraderIds?.includes(p.id)))
      })
      .catch(() => {})
  }, [p.id])

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('')
    try { await job() } catch (e) { setError(e instanceof Error ? e.message : 'Bajarilmadi') }
    setBusy(false)
  }

  const follow = () => run(async () => {
    const copiers = (await listMt5Accounts()).accounts.filter((a) => a.role === 'copier')
    if (!copiers.length) throw new Error('Avval nusxalovchi hisobini ulang: Profil → Broker ulash')
    const free = copiers.filter((a) => !a.followTraderIds?.length)
    if (!free.length) {
      if (copiers.some((a) => a.followTraderIds?.includes(p.id))) { setChosen(true); return }
      throw new Error('Treyder tanlangan, o‘zgartirib bo‘lmaydi. Boshqa treyder uchun yangi nusxalovchi hisob ulang.')
    }
    for (const a of free) await setMt5AccountSettings(a.id, { lotMode: a.lotMode, lotValue: a.lotValue, maxLot: a.maxLot, followTraderIds: [p.id] })
    setChosen(true)
    setFreeLogins([])
    setMessage('Nusxalash yoqildi. Lot sozlamalari: Portfel.')
  })

  const copyControls = chosen ? (
    <button type="button" className="btn-outline block" disabled><Icon name="check" size={15} /> Tanlangan treyder</button>
  ) : confirming ? (
    <>
      <p className="st-text">{freeLogins.length ? `Ulanadigan hisob: ${freeLogins.join(', ')}. ` : ''}Tanlangan treyderni keyin o‘zgartirib bo‘lmaydi. Davom etasizmi?</p>
      <button type="button" className="btn-primary block" disabled={busy} onClick={() => { setConfirming(false); void follow() }}>Ha, nusxalash</button>
      <button type="button" className="btn-outline block" onClick={() => setConfirming(false)}>Bekor qilish</button>
    </>
  ) : (
    <button type="button" className="btn-primary block" disabled={busy} onClick={() => setConfirming(true)}>Nusxalashni boshlash</button>
  )

  if (p.own) {
    return (
      <div className="panel">
        <p className="st-text">Bu sizning treyder hisobingiz. Undan o‘z nusxalovchi hisobingizga nusxalashingiz mumkin. Obuna narxi: Profil → To‘lov usullari.</p>
        {copyControls}
        {error && <p className="mt5-error">{error}</p>}
      </div>
    )
  }

  return (
    <div className="panel">
      {p.locked ? (
        <>
          <p className="st-text"><Icon name="lock" size={14} /> Username va nusxalash obunadan keyin ochiladi.</p>
          <button type="button" className="btn-primary block" onClick={() => setMessage('To‘lov usuli tayyorlanmoqda. Tez orada ochiladi.')}>Obuna bo‘lish · ${p.price} / 30 kun</button>
          <button type="button" className="btn-outline block" disabled><Icon name="lock" size={15} /> Nusxalashni boshlash</button>
        </>
      ) : (
        <>
          {p.paidUntil && p.price ? <p className="st-text">Obuna {new Date(p.paidUntil).toLocaleDateString('ru-RU')} gacha faol.</p> : null}
          {copyControls}
        </>
      )}
      {message && <p className="mt5-ok">{message}</p>}
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
