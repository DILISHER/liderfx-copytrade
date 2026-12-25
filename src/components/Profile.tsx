import { useEffect, useState } from 'react'
import { backendGetState, getBackendSession, getMyPhoto, listMt5Accounts, peekMt5Accounts, waitForBackendSession, type Mt5Account } from '../backend'
import { Icon } from './Icons'
import { PinInput } from './LockScreen'
import { LANGUAGE_OPTIONS, type LanguageId } from '../i18n'
import { biometric, checkPin, enableFaceId, faceIdOn, hasPin, removePin, savePin, BIO_KEY } from '../utils/lock'
import type { Tab } from '../types'

interface Props {
  user?: { first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  onNavigate: (t: Tab) => void
  onLinkAccount: () => void
  language: LanguageId
  notificationsOn: boolean
  onNotificationsChange: (v: boolean) => void
}

function Toggle({ on, label, disabled, onClick }: { on: boolean; label: string; disabled?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`tgl ${on ? 'on' : ''}`} onClick={onClick}><i /></button>
}

// Profil = shaxsiy ma'lumot (kim, nechta hisob ulangan, xavfsizlik).
// Bo'limlarga o'tish menyuda (DrawerMenu), hisoblar va balans Portfelda.
export function Profile({ user, isTelegram, onNavigate, onLinkAccount, language, notificationsOn, onNotificationsChange }: Props) {
  const [pinOn, setPinOn] = useState(hasPin)
  // Treyder bo'limlari faqat "Treyder" sifatida ro'yxatdan o'tganlarga ko'rinadi.
  const [role, setRole] = useState(() => localStorage.getItem('ct_user_role_v1'))
  const isTrader = role === 'trader'
  useEffect(() => {
    void (async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (!getBackendSession()) return
      const reg = await backendGetState(getBackendSession(), 'ct_registration_v1').catch(() => null) as { role?: string } | null
      if (reg?.role) setRole(reg.role)
    })()
  }, [])
  const [faceOn, setFaceOn] = useState(faceIdOn)
  const [faceAvailable, setFaceAvailable] = useState(false)
  const [hint, setHint] = useState('')
  const [copied, setCopied] = useState(false)
  const [pinForm, setPinForm] = useState<null | { first: string; second: string }>(null)

  useEffect(() => { void biometric().then((b) => setFaceAvailable(Boolean(b))) }, [])

  const submitPin = async () => {
    if (!pinForm) return
    if (pinOn) {
      if (!(await checkPin(pinForm.first))) { setHint('PIN noto‘g‘ri'); return }
      removePin(); setPinOn(false); setFaceOn(false)
    } else {
      if (pinForm.first !== pinForm.second) { setHint('PIN-kodlar bir xil emas'); return }
      await savePin(pinForm.first); setPinOn(true)
    }
    setHint(''); setPinForm(null)
  }

  const toggleFace = async () => {
    setHint('')
    if (faceOn) { localStorage.removeItem(BIO_KEY); setFaceOn(false); return }
    if (!pinOn) { setHint('Avval PIN-kodni yoqing'); return }
    if (await enableFaceId()) setFaceOn(true)
    else setHint('Face ID yoqilmadi: ruxsat berilmadi')
  }

  const row = (icon: Parameters<typeof Icon>[0]['name'], label: string, go: () => void, value?: string) => (
    <button type="button" className="set-row" onClick={go}>
      <Icon name={icon} size={19} /><span>{label}</span>
      {value && <em>{value}</em>}
      <b aria-hidden="true">›</b>
    </button>
  )
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Mehmon'
  const sub = user?.username ? `@${user.username}` : isTelegram ? 'Telegram foydalanuvchisi' : 'Brauzer rejimi — Telegram ichida oching'
  const [accounts, setAccounts] = useState<Mt5Account[] | null>(() => peekMt5Accounts() ?? null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (cancelled || !getBackendSession()) { if (!cancelled) setAccounts([]); return }
      try {
        const r = await listMt5Accounts()
        if (!cancelled) setAccounts(r.accounts)
      } catch {
        if (!cancelled) setAccounts([])
      }
    })()
    return () => { cancelled = true }
  }, [])

  // Telegram profil rasmi: initData har doim ham bermaydi, shuning uchun serverdan olinadi.
  const [photo, setPhoto] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      const url = getBackendSession() ? await getMyPhoto() : null
      if (!cancelled) setPhoto(url)
    })()
    return () => { cancelled = true }
  }, [])
  const avatar = photo ?? user?.photo_url

  const total = accounts?.length
  const running = accounts?.filter((a) => a.status === 'deployed').length
  const followers = accounts?.filter((a) => a.role === 'copier').length

  return (
    <div className="screen">
      <section className="panel">
        <div className="pf-head">
          {avatar
            ? <img className="pf-avatar" src={avatar} alt="" />
            : <div className="pf-avatar">{name.slice(0, 1).toUpperCase()}</div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="pf-name">{name}</div>
            <div className="pf-sub">{sub}</div>
          </div>
        </div>
        <div className="pf-stats">
          <div><small>MT5 hisoblar</small><b>{total ?? '…'}</b></div>
          <div><small>Ishlayabdi</small><b>{running ?? '…'}</b></div>
          <div><small>Nusxalovchi</small><b>{followers ?? '…'}</b></div>
        </div>
      </section>

      <section className="set-group">
        {row('bank', 'Broker hisobi', onLinkAccount)}
        {row('wallet', 'To‘lov usullari', () => onNavigate('payments'))}
        {row('check', 'Ro‘yxatdan o‘tish', () => onNavigate('register'))}
        {isTrader && row('chart', 'Mening treyder sahifam', () => onNavigate('mypage'))}
        {isTrader && row('send', 'Kanallarim', () => onNavigate('channels'))}
        {role === 'copy_trader' && row('users', 'Kuzatilayotgan treyderlar', () => onNavigate('following'))}
        {row('copy', 'Referal havola', () => {
          void navigator.clipboard.writeText(`https://t.me/LiderFX_bot?startapp=ref_${(user as { id?: number } | null | undefined)?.id ?? 'demo'}`)
            .then(() => setCopied(true)).catch(() => {})
        }, copied ? 'Nusxa olindi' : 'Nusxa olish')}
      </section>

      <h3 className="set-title">Xavfsizlik</h3>
      <section className="set-group">
        <div className="set-row">
          <Icon name="shield" size={19} /><span>Parol / PIN-kod</span>
          <Toggle on={pinOn} label="PIN-kod" onClick={() => { setHint(''); setPinForm(pinForm ? null : { first: '', second: '' }) }} />
        </div>
        {pinForm && (
          <div className="set-form">
            <PinInput label={pinOn ? 'O‘chirish uchun joriy PIN' : 'Yangi PIN (4 raqam)'} value={pinForm.first} onChange={(v) => setPinForm({ ...pinForm, first: v })} />
            {!pinOn && <PinInput label="PINni takrorlang" value={pinForm.second} onChange={(v) => setPinForm({ ...pinForm, second: v })} />}
            <button type="button" className="btn-primary block" disabled={pinForm.first.length !== 4 || (!pinOn && pinForm.second.length !== 4)} onClick={() => void submitPin()}>{pinOn ? 'PIN-kodni o‘chirish' : 'PIN-kodni yoqish'}</button>
          </div>
        )}
        {row('shieldCheck', 'Xavfsizlik markazi', () => onNavigate('security'))}
        <div className="set-row">
          <Icon name="user" size={19} />
          <span>Face ID{!faceAvailable && <small>Faqat telefondagi Telegram’da</small>}</span>
          <Toggle on={faceOn} label="Face ID" disabled={!faceAvailable && !faceOn} onClick={() => void toggleFace()} />
        </div>
        {row('laptop', 'Ulangan qurilmalar', () => onNavigate('devices'))}
      </section>
      {hint && <p className="st-error">{hint}</p>}

      <h3 className="set-title">Sozlamalar</h3>
      <section className="set-group">
        <div className="set-row">
          <Icon name="bell" size={19} /><span>Bildirishnomalar</span>
          <Toggle on={notificationsOn} label="Bildirishnomalar" onClick={() => onNotificationsChange(!notificationsOn)} />
        </div>
        {row('globe', 'Til', () => onNavigate('language'), LANGUAGE_OPTIONS.find((o) => o.id === language)?.native)}
      </section>

      <div className="version">CopyFX · LiderFX Mini App · v0.2.0</div>
    </div>
  )
}
