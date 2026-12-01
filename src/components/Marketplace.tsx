import { useMemo, useState } from 'react'
import { TraderCard } from './TraderCard'
import { Baskets } from './Baskets'
import { Squads } from './Squads'
import { Icon } from './Icons'
import { useT } from '../i18n'
import { EXCHANGES } from '../data/mockData'
import type { Basket, Exchange, RiskLevel, Squad, SquadJoin, Trader } from '../types'

type SortKey = 'roi30d' | 'followers' | 'winRate'
type Segment = 'traders' | 'baskets' | 'squads'

interface Props {
  traders: Trader[]
  baskets: Basket[]
  squads: Squad[]
  joins: SquadJoin[]
  copiedIds: Set<string>
  onOpen: (t: Trader) => void
  onCopyBasket: (b: Basket) => void
  onJoinSquad: (s: Squad) => void
  onLeaveSquad: (s: Squad) => void
}

export function Marketplace({
  traders, baskets, squads, joins, copiedIds, onOpen, onCopyBasket, onJoinSquad, onLeaveSquad,
}: Props) {
  const tr = useT()
  const [segment, setSegment] = useState<Segment>('traders')
  const [query, setQuery] = useState('')
  const [exchange, setExchange] = useState<Exchange | 'all'>('all')
  const [risk, setRisk] = useState<RiskLevel | 'all'>('all')
  const [sort, setSort] = useState<SortKey>('roi30d')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return traders
      .filter((t) => (exchange === 'all' || t.exchange === exchange) && (risk === 'all' || t.risk === risk))
      .filter((t) => !q || `${t.name} ${t.handle} ${t.specialties.join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => b[sort] - a[sort])
  }, [traders, query, exchange, risk, sort])

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('traders')}</h1>
          <p>{tr('marketplaceDesc')}</p>
        </div>
        <div className="live-badge"><i /> {tr('live')}</div>
      </header>

      <div className="segmented">
        <button className={segment === 'traders' ? 'active' : ''} onClick={() => setSegment('traders')}>
          <Icon name="user" size={15} /> {tr('traders')}
        </button>
        <button className={segment === 'baskets' ? 'active' : ''} onClick={() => setSegment('baskets')}>
          <Icon name="layers" size={15} /> {tr('baskets')}
        </button>
        <button className={segment === 'squads' ? 'active' : ''} onClick={() => setSegment('squads')}>
          <Icon name="users" size={15} /> {tr('squads')}
        </button>
      </div>

      {segment === 'traders' && (
        <>
          <div className="search-box">
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('searchPlaceholder')}
            />
            {query && <button onClick={() => setQuery('')} className="clear"><Icon name="close" size={14} /></button>}
          </div>

          <div className="filter-scroll">
            <button className={`chip ${exchange === 'all' ? 'active' : ''}`} onClick={() => setExchange('all')}>Barchasi</button>
            {EXCHANGES.map((e) => (
              <button
                key={e.id}
                className={`chip ${exchange === e.id ? 'active' : ''}`}
                onClick={() => setExchange(e.id)}
              >
                <i className="dot" style={{ background: e.color }} /> {e.label}
              </button>
            ))}
          </div>

          <div className="secondary-row">
            <div className="filter-scroll small">
              {(['all', 'low', 'medium', 'high'] as const).map((r) => (
                <button key={r} className={`chip tiny ${risk === r ? 'active' : ''}`} onClick={() => setRisk(r)}>
                  {r === 'all' ? tr('riskAll') : r === 'low' ? tr('low') : r === 'medium' ? tr('medium') : tr('high')}
                </button>
              ))}
            </div>
            <select className="sort-select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="roi30d">{tr('sortRoi')}</option>
              <option value="followers">{tr('sortFollowers')}</option>
              <option value="winRate">{tr('sortWinRate')}</option>
            </select>
          </div>

          <div className="result-count">{list.length} {tr('tradersFound')}</div>

          <div className="card-list">
            {list.map((t) => (
              <TraderCard key={t.id} trader={t} copied={copiedIds.has(t.id)} onOpen={onOpen} />
            ))}
            {list.length === 0 && <div className="empty">{tr('notFound')}</div>}
          </div>
        </>
      )}

      {segment === 'baskets' && <Baskets baskets={baskets} traders={traders} onCopy={onCopyBasket} />}
      {segment === 'squads' && (
        <Squads squads={squads} traders={traders} joins={joins} onJoin={onJoinSquad} onLeave={onLeaveSquad} />
      )}
    </div>
  )
}
