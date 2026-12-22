import { useEffect, useState } from 'react'
import { getBackendSession, listDevices, listMt5Accounts, listPublicTraders, setDeviceAccess, waitForBackendSession, type Device } from '../backend'
import { isLanguageId, LANGUAGE_OPTIONS, type LanguageId } from '../i18n'
import { faceIdOn, hasPin } from '../utils/lock'
import { Icon } from './Icons'

async function session() {
  if (!getBackendSession()) await waitForBackendSession(8000)
  return Boolean(getBackendSession())
}

export function SecurityCenter({ onClearLocalData }: { onClearLocalData: () => void }) {
  const rows: [string, string, boolean][] = [
    ['Telegram orqali kirish', 'Har kirishda server Telegram imzosini tekshiradi', Boolean(getBackendSession())],
    ['MT5 paroli', 'Serverda AES-256-GCM bilan shifrlanadi, telefonga qaytmaydi', true],
    ['PIN-kod', hasPin() ? 'Yoqilgan: ilova ochilganda so‘raladi' : 'O‘chirilgan', hasPin()],
    ['Face ID', faceIdOn() ? 'Yoqilgan' : 'O‘chirilgan', faceIdOn()],
  ]
  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="shield" size={16} /> Xavfsizlik va maxfiylik</h3>
        {rows.map(([title, text, ok]) => (
          <div className="sec-row" key={title}>
            <span className={`sec-dot ${ok ? 'ok' : ''}`}><Icon name={ok ? 'check' : 'lock'} size={14} /></span>
            <div><strong>{title}</strong><small>{text}</small></div>
          </div>
        ))}
        <p className="st-text">Qo‘shimcha himoya uchun Telegram’da “Ikki bosqichli tasdiqlash” ni yoqing (Sozlamalar → Maxfiylik).</p>
        <button type="button" className="btn-outline block" onClick={onClearLocalData}>Mahalliy ma’lumotni tozalash</button>
      </section>
    </div>
  )
}

export function LanguagePage({ language, onChange }: { language: LanguageId; onChange: (v: LanguageId) => void }) {
  return (
    <div className="screen">
      <section className="panel">
        <div className="st-list">
          {LANGUAGE_OPTIONS.map((o) => (
            <button key={o.id} type="button" className={`st-option ${language === o.id ? 'on' : ''}`} aria-pressed={language === o.id} onClick={() => { if (isLanguageId(o.id)) onChange(o.id) }}>
              <span>{o.native}</span>
              {language === o.id && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

const when = (iso: string) => new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function DevicesPage() {
  const [devices, setDevices] = useState<Device[] | null>(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState('')

  const load = async () => {
    if (!(await session())) { setError('Ro‘yxat faqat Telegram ichida ko‘rinadi'); setDevices([]); return }
    try { setDevices(await listDevices()) } catch (e) { setError(e instanceof Error ? e.message : 'Ro‘yxat olinmadi'); setDevices([]) }
  }
  useEffect(() => { void load() }, [])

  const change = async (id: string, allowed: boolean) => {
    setAsking('')
    setError('')
    try { await setDeviceAccess(id, allowed); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Bajarilmadi') }
  }

  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="laptop" size={16} /> Ulangan qurilmalar</h3>
        {devices === null && <p className="st-text">Yuklanmoqda…</p>}
        {devices?.map((d) => (
          <div className="sec-row" key={d.id}>
            <span className={`sec-dot ${d.revoked ? '' : 'ok'}`}><Icon name="laptop" size={14} /></span>
            <div>
              <strong>{d.label}</strong>
              <small>{d.current ? 'Shu qurilma' : d.revoked ? 'Chiqarib tashlangan' : `Oxirgi kirish: ${when(d.lastSeen)}`}</small>
            </div>
            {!d.current && (d.revoked
              ? <button type="button" className="btn-small outline neutral" onClick={() => void change(d.id, true)}>Ruxsat berish</button>
              : asking === d.id
                ? <button type="button" className="btn-small danger" onClick={() => void change(d.id, false)}>Tasdiqlash</button>
                : <button type="button" className="btn-small danger soft" onClick={() => setAsking(d.id)}>Chiqarish</button>)}
          </div>
        ))}
        {error && <p className="mt5-error">{error}</p>}
        <p className="st-text">Begona qurilmani ko‘rsangiz, Telegram’ning o‘zida ham “Qurilmalar” bo‘limidan o‘sha seansni yoping.</p>
      </section>
    </div>
  )
}

export function FollowingPage({ onOpenMarket }: { onOpenMarket: () => void }) {
  const [list, setList] = useState<{ id: string; name: string; server: string }[] | null>(null)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!(await session())) { if (!cancelled) setList([]); return }
      try {
        const [{ accounts }, traders] = await Promise.all([listMt5Accounts(), listPublicTraders()])
        const ids = new Set(accounts.flatMap((a) => a.followTraderIds ?? []))
        if (!cancelled) setList(traders.filter((t) => ids.has(t.id)).map((t) => ({ id: t.id, name: t.ownerName || t.loginMasked, server: t.server })))
      } catch { if (!cancelled) setList([]) }
    })()
    return () => { cancelled = true }
  }, [])
  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="users" size={16} /> Kuzatilayotgan treyderlar</h3>
        {list === null && <p className="st-text">Yuklanmoqda…</p>}
        {list?.length === 0 && <p className="st-text">Hozircha hech kimni kuzatmayapsiz.</p>}
        {list?.map((t) => (
          <div className="sec-row" key={t.id}>
            <span className="sec-dot ok"><Icon name="user" size={14} /></span>
            <div><strong>{t.name}</strong><small>{t.server}</small></div>
          </div>
        ))}
        <button type="button" className="btn-outline block" onClick={onOpenMarket}>Treyderlarni ko‘rish</button>
      </section>
    </div>
  )
}
