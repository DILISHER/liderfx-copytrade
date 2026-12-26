import { useEffect, useState } from 'react'
import { getBackendSession, getTraderProfile, listPublicTraders, peekPublicTraders, peekTraderProfile, waitForBackendSession, type PublicTrader, type TraderProfile } from '../backend'
import { Icon } from './Icons'
import { TraderPage } from './TraderPage'
import { useBackHandler } from '../hooks/useBack'
import { useT } from '../i18n'
import { pct } from '../utils/format'

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
const nameOf = (t: PublicTrader) => t.ownerName || t.loginMasked
const initials = (t: PublicTrader) => nameOf(t).slice(0, 2).toUpperCase()

// Oylik reyting: ro'yxatdan o'tgan treyderlar, oxirgi tugagan oy natijasi bo'yicha.
export function Leaderboard() {
  const tr = useT()
  const [traders, setTraders] = useState<PublicTrader[] | null>(() => peekPublicTraders() ?? null)
  const [profile, setProfile] = useState<TraderProfile | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      const items = getBackendSession() ? await listPublicTraders().catch(() => null) : null
      if (!cancelled) setTraders((previous) => items ?? previous ?? [])
    })()
    return () => { cancelled = true }
  }, [])

  useBackHandler(profile ? () => setProfile(null) : null)

  const open = (id: string) => {
    const saved = peekTraderProfile(id)
    if (saved) setProfile(saved)
    getTraderProfile(id).then((p) => { setProfile(p); window.scrollTo({ top: 0 }) }).catch(() => {})
  }

  if (profile) return <div className="screen"><TraderPage p={profile} /></div>

  const list = (traders ?? []).filter((t) => t.listed && t.month).sort((a, b) => b.month!.pct - a.month!.pct)
  // Sarlavhadagi oy: oxirgi tugagan oy (server ham shu oyni hisoblaydi).
  const now = new Date()
  const month = MONTHS[new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).getUTCMonth()]

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('leaderboard')}</h1>
          <p>{month} oyi natijalari · har oy boshida yangilanadi</p>
        </div>
        <span className="trophy-icon"><Icon name="trophy" size={22} /></span>
      </header>

      <div className="podium">
        {list.slice(0, 3).map((t, i) => (
          <button type="button" key={t.id} className={`podium-item rank-${i + 1}`} onClick={() => open(t.id)}>
            <span className="medal">{['🥇', '🥈', '🥉'][i]}</span>
            <div className="avatar sm"><span>{initials(t)}</span></div>
            <strong>{nameOf(t).split(' ')[0]}</strong>
            <small className={t.month!.pct >= 0 ? 'up' : 'down'}>{pct(t.month!.pct)}</small>
          </button>
        ))}
      </div>

      <div className="leader-list">
        {list.slice(3).map((t, i) => (
          <button type="button" className="leader-row" key={t.id} onClick={() => open(t.id)}>
            <span className="rank">#{i + 4}</span>
            <div className="avatar sm"><span>{initials(t)}</span></div>
            <div className="leader-id">
              <strong>{nameOf(t)}</strong>
              <small>{t.month!.trades} ta bitim</small>
            </div>
            <div className="leader-roi">
              <strong className={t.month!.pct >= 0 ? 'up' : 'down'}>{pct(t.month!.pct)}</strong>
              <small>oylik ROI</small>
            </div>
          </button>
        ))}
      </div>
      {traders && !list.length && <div className="empty">{month} oyida kamida 5 ta bitim yopgan treyder hali yo‘q.</div>}
    </div>
  )
}
