import { useMemo, useState } from 'react'
import { Icon } from './Icons'
import type { NotificationSettings } from '../types'
import { isLanguageId, LANGUAGE_OPTIONS, t, type LanguageId } from '../i18n'

interface TgUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
}

interface Props {
  user?: TgUser | null
  isTelegram: boolean
  darkMode: boolean
  onDarkModeChange: (value: boolean) => void
  language: LanguageId
  onLanguageChange: (value: LanguageId) => void
  notificationSettings: NotificationSettings
  onOpenNotifications: () => void
  onOpenRegister: () => void
  onOpenPortfolio: () => void
  onOpenProfile: () => void
  onClearLocalData: () => void
  onNavigate: (t: import('../types').Tab) => void
}

interface BasicInformation {
  firstName: string
  lastName: string
  username: string
  email: string
  photoUrl: string
}

interface ExternalAccounts {
  telegram: string
  instagram: string
  youtube: string
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch {
    return fallback
  }
}

function base32(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let out = ''
  let buffer = 0
  let bits = 0
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += alphabet[(buffer >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += alphabet[(buffer << (5 - bits)) & 31]
  return out
}

export function Settings({
  user, isTelegram, darkMode, onDarkModeChange, language, onLanguageChange,
  notificationSettings, onOpenNotifications, onOpenRegister, onOpenPortfolio, onOpenProfile, onClearLocalData, onNavigate,
}: Props) {
  const tr = (key: Parameters<typeof t>[1]) => t(language, key)
  const [basic, setBasic] = useState<BasicInformation>(() => read('ct_basic_info_v1', {
    firstName: user?.first_name ?? '', lastName: user?.last_name ?? '', username: user?.username ?? '', email: '', photoUrl: user?.photo_url ?? '',
  }))
  const [external, setExternal] = useState<ExternalAccounts>(() => read('ct_external_accounts_v1', { telegram: '', instagram: '', youtube: '' }))
  const [twoFa, setTwoFa] = useState(() => read<{ enabled: boolean; secret: string }>('ct_2fa_v1', { enabled: false, secret: '' }))
  const [authCode, setAuthCode] = useState('')

  const referralLink = useMemo(() => {
    const id = user?.id ?? 'demo'
    return `https://t.me/LiderFX_bot?startapp=ref_${id}`
  }, [user?.id])

  const currentDevice = `${navigator.userAgent} · ${navigator.language}`

  const saveBasic = (next: BasicInformation) => {
    setBasic(next)
    localStorage.setItem('ct_basic_info_v1', JSON.stringify(next))
  }

  const saveExternal = (next: ExternalAccounts) => {
    setExternal(next)
    localStorage.setItem('ct_external_accounts_v1', JSON.stringify(next))
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text) } catch { /* clipboard yo'q */ }
  }

  const generate2fa = () => {
    const bytes = new Uint8Array(20)
    crypto.getRandomValues(bytes)
    const next = { enabled: twoFa.enabled, secret: base32(bytes) }
    setTwoFa(next)
    localStorage.setItem('ct_2fa_v1', JSON.stringify(next))
  }

  const toggle2fa = () => {
    // Real backend TOTP verify keyin; hozir UI + secret. `authCode` 6-digit validate.
    if (!twoFa.enabled && (!twoFa.secret || !/^\d{6}$/.test(authCode))) return
    const next = { ...twoFa, enabled: !twoFa.enabled }
    setTwoFa(next)
    localStorage.setItem('ct_2fa_v1', JSON.stringify(next))
    setAuthCode('')
  }

  const shareReferral = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'CopyTrade', url: referralLink }) ; return } catch { /* user canceled */ }
    }
    await copy(referralLink)
  }

  return (
    <div className="screen settings-screen">
      <header className="page-head">
        <div>
          <h1>{tr('menu')}</h1>
          <p>{tr('nastroyka')}</p>
        </div>
      </header>

      <div className="menu-list settings-list">
        <button className="menu-row" onClick={() => onNavigate('dashboard')}><span>▦</span><span>Dashboard</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('accounts')}><span>▤</span><span>MT5 Accounts</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('market')}><span>♟</span><span>My Traders</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={onOpenPortfolio}><Icon name="copy" size={18} /><span>Copy Trading</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('results')}><span>▦</span><span>Positions</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('results')}><span>◷</span><span>Trading History</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('analytics')}><span>◈</span><span>Statistics</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('subscription')}><span>★</span><span>Subscriptions</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={onOpenProfile}><Icon name="user" size={18} /><span>{tr('profile')}</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={onOpenNotifications}><Icon name="bell" size={18} /><span>{tr('notifications')}</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('journal')}><span>📖</span><span>Journal</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('markets')}><span>↗</span><span>Watchlist & Markets</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={() => onNavigate('support')}><span>✉</span><span>Support</span><Icon name="arrow" size={15} /></button>
        <button className="menu-row" onClick={onOpenRegister}><Icon name="check" size={18} /><span>Royxatdan o'tish</span><Icon name="arrow" size={15} /></button>
      </div>



      <section className="settings-card">
        <h3>{tr('nastroyka')}</h3>
        <label className="settings-row">
          <span><Icon name="flame" size={17} /> {tr('darkMode')}</span>
          <input type="checkbox" checked={darkMode} onChange={(e) => onDarkModeChange(e.target.checked)} />
        </label>
        <label className="settings-row">
          <span>{tr('language')}</span>
          <select value={language} onChange={(e) => onLanguageChange(isLanguageId(e.target.value) ? e.target.value : 'uz')}>
            {LANGUAGE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.native} · {o.label}</option>)}
          </select>
        </label>
      </section>

      <section className="settings-card">
        <h3>{tr('accountSecurity')}</h3>
        <div className="settings-subtitle">{tr('basicInformation')}</div>
        <div className="settings-grid">
          <label>Ism<input value={basic.firstName} onChange={(e) => saveBasic({ ...basic, firstName: e.target.value })} /></label>
          <label>Familiya<input value={basic.lastName} onChange={(e) => saveBasic({ ...basic, lastName: e.target.value })} /></label>
          <label>Username<input value={basic.username} onChange={(e) => saveBasic({ ...basic, username: e.target.value })} /></label>
          <label>Email<input value={basic.email} onChange={(e) => saveBasic({ ...basic, email: e.target.value })} /></label>
          <label>Avatar URL<input value={basic.photoUrl} onChange={(e) => saveBasic({ ...basic, photoUrl: e.target.value })} /></label>
        </div>

        <div className="settings-subtitle">{tr('externalAccounts')}</div>
        <div className="external-grid">
          <label>Telegram<input value={external.telegram || (user?.username ? `@${user.username}` : '')} disabled={!isTelegram && !external.telegram} onChange={(e) => saveExternal({ ...external, telegram: e.target.value })} /></label>
          <label>Instagram<input placeholder="@instagram" value={external.instagram} onChange={(e) => saveExternal({ ...external, instagram: e.target.value })} /></label>
          <label>YouTube<input placeholder="@youtube" value={external.youtube} onChange={(e) => saveExternal({ ...external, youtube: e.target.value })} /></label>
          <button className="btn-outline" type="button">{tr('connect')} Telegram / Instagram / YouTube</button>
        </div>

        <div className="settings-subtitle">{tr('googleAuthenticator')}</div>
        <p className="settings-note">UI + secret; backend TOTP verify keyin. Real 2FA hozir yo'q.</p>
        <div className="settings-actions">
          <button className="btn-outline" type="button" onClick={generate2fa}>Generate secret</button>
          <button className="btn-outline" type="button" onClick={() => copy(twoFa.secret)}><Icon name="copy" size={15} />{tr('copy')}</button>
        </div>
        {twoFa.secret && <>
          <input className="secret-input" readOnly value={twoFa.secret} />
          <input
            className="secret-input" inputMode="numeric" maxLength={6} placeholder="6-digit code"
            value={authCode} onChange={(e) => setAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <button className={twoFa.enabled ? 'btn' : 'btn-outline'} type="button" onClick={toggle2fa}>
            {twoFa.enabled ? '2FA enabled' : 'Enable 2FA'}
          </button>
        </>}

        <div className="settings-subtitle">{tr('loggedInDevice')}</div>
        <div className="device-row"><Icon name="shield" size={17} /><span>{tr('currentDevice')}</span><small>{currentDevice}</small></div>

        <div className="settings-subtitle">{tr('referralLink')}</div>
        <div className="referral-row"><input readOnly value={referralLink} /><button className="btn-outline" onClick={() => copy(referralLink)}>{tr('copy')}</button><button className="btn-outline" onClick={shareReferral}>{tr('share')}</button></div>

        <div className="settings-actions"><button className="btn-outline" onClick={onClearLocalData}>{tr('clearLocalData')}</button></div>
      </section>


      <section className="settings-card">
        <h3>{tr('notifications')}</h3>
        <div className="notification-summary">
          {Object.entries(notificationSettings).map(([key, value]) => <span key={key} className={value ? 'on' : ''}>{key}</span>)}
        </div>
        <button className="btn-outline" onClick={onOpenNotifications}>{tr('notifications')}</button>
      </section>

      <section className="settings-card">
        <h3>{tr('securityPrivacy')}</h3>
        <p>Demo rejim. Real money yo'q. `initData` server tekshiriladi; `initDataUnsafe` ishonchsiz.</p>
        <h3>{tr('support')}</h3><p>@LiderFX_bot</p>
        <h3>{tr('about')}</h3><p>CopyTrade Mini App · demo/simulyatsiya.</p>
      </section>
    </div>
  )
}
