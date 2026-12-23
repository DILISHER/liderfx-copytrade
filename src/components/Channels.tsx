import { useEffect, useState } from 'react'
import { addChannel, getBackendSession, listChannels, removeChannel, setChannelEnabled, waitForBackendSession, type Channel } from '../backend'

export function Channels() {
  const [list, setList] = useState<Channel[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    if (!getBackendSession()) await waitForBackendSession(8000)
    if (!getBackendSession()) { setList([]); return }
    await listChannels().then(setList).catch(() => setList([]))
  }
  useEffect(() => { void load() }, [])

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('')
    try { await action(); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Bajarilmadi') }
    setBusy(false)
  }

  return (
    <div className="screen">
      <section className="panel">
        <p className="st-text">Ochgan bitimlaringiz (juftlik, yo‘nalish, kirish, SL, TP) yoqilgan kanallarga o‘zi boradi. Lot, pul va hisob raqami yuborilmaydi.</p>
        <p className="st-text">1. <b>@LiderFX_bot</b>’ni kanalingizga admin qiling (post yozish ruxsati bilan).<br />2. Kanal o‘zi ro‘yxatga tushadi (yopiq kanal ham). Tushmasa, ochiq kanalda @username, yopiq kanalda istalgan post havolasini yozing.</p>
      </section>

      {list && list.length > 0 && (
        <section className="set-group" style={{ marginBottom: 12 }}>
          {list.map((c) => (
            <div className="set-row" key={c.chatId}>
              <span>{c.title}</span>
              <button type="button" className="btn-small" disabled={busy} onClick={() => void run(() => removeChannel(c.chatId))}>O‘chirish</button>
              <button type="button" role="switch" aria-checked={c.enabled} aria-label={c.title} disabled={busy} className={`tgl ${c.enabled ? 'on' : ''}`} onClick={() => void run(() => setChannelEnabled(c.chatId, !c.enabled))}><i /></button>
            </div>
          ))}
        </section>
      )}

      <section className="panel">
        <label className="cfx-field">
          <span>@username yoki post havolasi</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="@kanalim yoki t.me/c/123456/7" />
        </label>
        <button type="button" className="btn-primary block" disabled={busy || !name.trim()} onClick={() => void run(async () => { await addChannel(name); setName('') })}>Kanal qo‘shish</button>
        {error && <p className="st-error">{error}</p>}
      </section>
    </div>
  )
}
