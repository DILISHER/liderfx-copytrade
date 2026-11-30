import { Icon } from './Icons'
import { compact, money } from '../utils/format'
import type { Squad, SquadJoin, Trader } from '../types'

interface Props {
  squads: Squad[]
  traders: Trader[]
  joins: SquadJoin[]
  onJoin: (s: Squad) => void
  onLeave: (s: Squad) => void
}

export function Squads({ squads, traders, joins, onJoin, onLeave }: Props) {
  return (
    <div className="card-list">
      <div className="info-line"><Icon name="users" size={15} /> Do'stlar bilan birlashib, kichik kapital bilan kopiyalang</div>
      {squads.map((s) => {
        const trader = traders.find((t) => t.id === s.traderId)!
        const mine = joins.find((j) => j.squadId === s.id)
        const pooled = s.pooled + (mine?.amount ?? 0)
        const progress = Math.min(100, (pooled / s.target) * 100)
        const members = s.members + (mine ? 1 : 0)

        return (
          <div className="squad-card" key={s.id}>
            <div className="basket-head">
              <div className="avatar" style={{ background: `${s.color}22`, borderColor: `${s.color}55` }}>
                <span>{s.emoji}</span>
              </div>
              <div className="basket-id">
                <strong>{s.name}</strong>
                <small>{members}/{s.maxMembers} a'zo · {trader.name}</small>
              </div>
              {mine && <span className="joined-pill">Siz bor</span>}
            </div>

            <p className="basket-desc">{s.description}</p>

            <div className="squad-progress-head">
              <span>${money(pooled)} / ${money(s.target)}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            <div className="squad-progress"><div style={{ width: `${progress}%`, background: s.color }} /></div>

            <div className="squad-foot">
              <span><Icon name="user" size={13} /> {compact(members)} a'zo</span>
              <span><Icon name="copy" size={13} /> {trader.avatar} {trader.name}</span>
              {mine ? (
                <button className="btn-small outline" onClick={() => onLeave(s)}>Chiqish</button>
              ) : (
                <button className="btn-small" onClick={() => onJoin(s)}>Qo'shilish</button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
