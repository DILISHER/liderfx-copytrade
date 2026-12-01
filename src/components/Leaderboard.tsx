import { useState } from 'react'
import { Icon } from './Icons'
import { compact, pct } from '../utils/format'
import { useT } from '../i18n'
import { EXCHANGES } from '../data/mockData'
import type { Exchange, Trader } from '../types'

interface Props {
  traders: Trader[]
  onOpen: (t: Trader) => void
}

export function Leaderboard({ traders, onOpen }: Props) {
  const tr = useT()
  const [exchange, setExchange] = useState<Exchange | 'all'>('all')
  const list = [...traders]
    .filter((t) => exchange === 'all' || t.exchange === exchange)
    .sort((a, b) => b.roi30d - a.roi30d)

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('leaderboard')}</h1>
          <p>Eng yaxshi natijalar · oxirgi 30 kun</p>
        </div>
        <span className="trophy-icon"><Icon name="trophy" size={22} /></span>
      </header>

      <div className="filter-scroll">
        <button className={`chip ${exchange === 'all' ? 'active' : ''}`} onClick={() => setExchange('all')}>{tr('all')}</button>
        {EXCHANGES.map((e) => (
          <button key={e.id} className={`chip ${exchange === e.id ? 'active' : ''}`} onClick={() => setExchange(e.id)}>
            <i className="dot" style={{ background: e.color }} /> {e.label}
          </button>
        ))}
      </div>

      <div className="podium">
        {list.slice(0, 3).map((t, i) => (
          <button key={t.id} className={`podium-item rank-${i + 1}`} onClick={() => onOpen(t)}>
            <span className="medal">{['🥇', '🥈', '🥉'][i]}</span>
            <div className="avatar sm" style={{ background: `${t.color}22`, borderColor: `${t.color}55` }}>
              <span>{t.avatar}</span>
            </div>
            <strong>{t.name.split(' ')[0]}</strong>
            <small className="up">{pct(t.roi30d)}</small>
          </button>
        ))}
      </div>

      <div className="leader-list">
        {list.slice(3).map((t, i) => (
          <button className="leader-row" key={t.id} onClick={() => onOpen(t)}>
            <span className="rank">#{i + 4}</span>
            <div className="avatar sm" style={{ background: `${t.color}22`, borderColor: `${t.color}55` }}>
              <span>{t.avatar}</span>
            </div>
            <div className="leader-id">
              <strong>{t.name}</strong>
              <small>{compact(t.followers)} obonachi</small>
            </div>
            <div className="leader-roi">
              <strong className={t.roi30d >= 0 ? 'up' : 'down'}>{pct(t.roi30d)}</strong>
              <small>{t.winRate}% g'alaba</small>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
