import { Icon } from './Icons'
import { Sparkline } from './Sparkline'
import { compact, pct } from '../utils/format'
import { useT } from '../i18n'
import { EXCHANGES } from '../data/mockData'
import type { Trader } from '../types'

interface Props {
  trader: Trader
  copied: boolean
  onOpen: (t: Trader) => void
}

export function TraderCard({ trader, copied, onOpen }: Props) {
  const exchange = EXCHANGES.find((e) => e.id === trader.exchange)!
  const tr = useT()
  const positive = trader.roi30d >= 0

  return (
    <button className="trader-card" onClick={() => onOpen(trader)}>
      <div className="tc-top">
        <div className="avatar" style={{ background: `${trader.color}22`, borderColor: `${trader.color}55` }}>
          <span>{trader.avatar}</span>
        </div>
        <div className="tc-id">
          <div className="tc-name">
            {trader.name}
            {trader.verified && <span className="verified"><Icon name="check" size={11} /></span>}
          </div>
          <div className="tc-handle">{trader.handle}</div>
        </div>
        {trader.traderLevel && <span className="tag risk-tag">{trader.traderLevel}</span>}
        <span className="exchange-pill" style={{ color: exchange.color, borderColor: `${exchange.color}55` }}>
          <i style={{ background: exchange.color }} />
          {exchange.label}
        </span>
      </div>

      <div className="tc-mid">
        <div className="tc-roi">
          <span className={positive ? 'up' : 'down'}>{pct(trader.roi30d)}</span>
          <small>30 kunlik ROI</small>
        </div>
        <div className="tc-spark">
          <Sparkline values={trader.equity} positive={positive} id={trader.id} height={42} />
        </div>
      </div>

      <div className="tc-bottom">
        <span><Icon name="user" size={13} /> {compact(trader.followers)}</span>
        <span><Icon name="copy" size={13} /> {compact(trader.copiers)}</span>
        <span className={`risk risk-${trader.risk}`}>{tr(trader.risk)}</span>
        {copied && <span className="copying-badge">Kopiyalanmoqda</span>}
      </div>
    </button>
  )
}
