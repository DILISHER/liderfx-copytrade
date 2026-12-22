import { Icon } from './Icons'
import { pct } from '../utils/format'
import type { Basket, Trader } from '../types'

interface Props {
  baskets: Basket[]
  traders: Trader[]
  onCopy: (b: Basket) => void
}

export function Baskets({ baskets, traders, onCopy }: Props) {
  return (
    <div className="card-list">
      <div className="info-line"><Icon name="layers" size={15} /> Namuna: haqiqiy hisobga ulanmagan. Haqiqiy basket — Portfel → sozlamada ulush bering</div>
      {baskets.map((b) => {
        const members = b.members.map((m) => ({ ...m, trader: traders.find((t) => t.id === m.traderId)! }))
        const roi = members.reduce((s, m) => s + (m.trader.roi30d * m.weight) / 100, 0)
        const win = members.reduce((s, m) => s + (m.trader.winRate * m.weight) / 100, 0)

        return (
          <div className="basket-card" key={b.id}>
            <div className="basket-head">
              <div className="avatar" style={{ background: `${b.color}22`, borderColor: `${b.color}55` }}>
                <span>{b.emoji}</span>
              </div>
              <div className="basket-id">
                <strong>{b.name}</strong>
                <small>{members.length} treyder · muvozanatli</small>
              </div>
              <span className={roi >= 0 ? 'up' : 'down'}>{pct(roi)}</span>
            </div>
            <p className="basket-desc">{b.description}</p>

            <div className="basket-members">
              {members.map((m) => (
                <div className="basket-member" key={m.traderId}>
                  <span className="mini-avatar" style={{ background: `${m.trader.color}22` }}>{m.trader.avatar}</span>
                  <span className="bm-name">{m.trader.name}</span>
                  <span className="bm-weight">{m.weight}%</span>
                </div>
              ))}
            </div>

            <div className="basket-foot">
              <span>G'alaba: <strong>{win.toFixed(1)}%</strong></span>
              <button className="btn-small" onClick={() => onCopy(b)}>Kopiyalash</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
