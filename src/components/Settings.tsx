import { useEffect, useMemo, useState } from 'react'
import { Icon } from './Icons'
import { isLanguageId, LANGUAGE_OPTIONS, t, type LanguageId } from '../i18n'

interface Props {
  user?: { id: number } | null
  darkMode: boolean
  onDarkModeChange: (value: boolean) => void
  language: LanguageId
  onLanguageChange: (value: LanguageId) => void
  onClearLocalData: () => void
}

// Faqat xavfsizlik, til va mavzu. Shaxsiy ma'lumot "Ro'yxatdan o'tish" ekranida.
export function Settings({ user, darkMode, onDarkModeChange, language, onLanguageChange, onClearLocalData }: Props) {
  const tr = (key: Parameters<typeof t>[1]) => t(language, key)
  const [copied, setCopied] = useState(false)
  // Avvalgi versiyadagi soxta 2FA maxfiy kalitni brauzerda ochiq saqlardi — uni o'chiramiz.
  useEffect(() => { try { localStorage.removeItem('ct_2fa_v1') } catch { /* ignore */ } }, [])

  const referralLink = useMemo(() => `https://t.me/LiderFX_bot?startapp=ref_${user?.id ?? 'demo'}`, [user?.id])

  const copy = async () => {
    try { await navigator.clipboard.writeText(referralLink); setCopied(true) } catch { /* clipboard yo'q */ }
  }

  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'CopyTrade', url: referralLink }); return } catch { /* bekor qilindi */ }
    }
    await copy()
  }

  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="flame" size={16} /> {tr('darkMode')}</h3>
        <div className="segmented">
          <button type="button" className={darkMode ? '' : 'active'} onClick={() => onDarkModeChange(false)}>Yorug‘</button>
          <button type="button" className={darkMode ? 'active' : ''} onClick={() => onDarkModeChange(true)}>Qorong‘i</button>
        </div>
      </section>

      <section className="panel">
        <h3 className="st-title"><Icon name="grid" size={16} /> {tr('language')}</h3>
        <div className="st-list">
          {LANGUAGE_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`st-option ${language === o.id ? 'on' : ''}`}
              aria-pressed={language === o.id}
              onClick={() => { if (isLanguageId(o.id)) onLanguageChange(o.id) }}
            >
              <span>{o.native}</span>
              {language === o.id && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3 className="st-title"><Icon name="shield" size={16} /> {tr('securityPrivacy')}</h3>
        <p className="st-text">
          Ilovaga kirish Telegram akkauntingiz orqali tekshiriladi. Himoyani kuchaytirish uchun Telegram’da
          “Ikki bosqichli tasdiqlash” ni yoqing (Sozlamalar → Maxfiylik).
        </p>
        <div className="st-sub">{tr('loggedInDevice')}</div>
        <div className="st-device"><strong>{tr('currentDevice')}</strong><small>{navigator.userAgent} · {navigator.language}</small></div>
        <button type="button" className="btn-outline block" onClick={onClearLocalData}>{tr('clearLocalData')}</button>
      </section>

      <section className="panel">
        <h3 className="st-title"><Icon name="users" size={16} /> {tr('referralLink')}</h3>
        <div className="st-device"><small>{referralLink}</small></div>
        <div className="st-row">
          <button type="button" className="btn-outline" onClick={copy}>{copied ? 'Nusxa olindi' : tr('copy')}</button>
          <button type="button" className="btn-outline" onClick={share}>{tr('share')}</button>
        </div>
      </section>
    </div>
  )
}
