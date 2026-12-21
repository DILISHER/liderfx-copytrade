import { useMemo, useState } from 'react'
import { TraderCard } from './TraderCard'
import { Baskets } from './Baskets'
import { Squads } from './Squads'
import { Icon } from './Icons'
import { useT } from '../i18n'
import type { Basket, Squad, SquadJoin, Trader } from '../types'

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
  const [filter, setFilter] = useState<'all' | 'low' | 'top'>('all')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return traders
      .filter((t) => filter !== 'low' || t.risk === 'low')
      .filter((t) => !q || `${t.name} ${t.handle} ${t.specialties.join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => (filter === 'top' ? b.roi30d - a.roi30d : b.followers - a.followers))
  }, [traders, query, filter])

  if (segment !== 'traders') {
    return (
      <div className="screen">
        <button type="button" className="back-link" onClick={() => setSegment('traders')}>
          <Icon name="chev" size={16} /> Treyderlar
        </button>
        {segment === 'baskets' && <Baskets baskets={baskets} traders={traders} onCopy={onCopyBasket} />}
        {segment === 'squads' && (
          <Squads squads={squads} traders={traders} joins={joins} onJoin={onJoinSquad} onLeave={onLeaveSquad} />
        )}
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="search-box">
        <Icon name="search" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Treyder qidirish" />
        {query && <button onClick={() => setQuery('')} className="clear" aria-label="Tozalash"><Icon name="close" size={14} /></button>}
      </div>

      <div className="seg">
        {([['all', 'Hammasi'], ['low', 'Past risk'], ['top', 'Eng foydali']] as const).map(([id, label]) => (
          <button key={id} type="button" className={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>

      <div className="card-list">
        {list.map((t) => (
          <TraderCard key={t.id} trader={t} copied={copiedIds.has(t.id)} onOpen={onOpen} />
        ))}
        {list.length === 0 && <div className="empty">{tr('notFound')}</div>}
      </div>

      <div className="section-head"><h3>Boshqa usullar</h3></div>
      <section className="panel flush">
        <button type="button" className="broker-row" onClick={() => setSegment('baskets')}>
          <span className="ico"><Icon name="layers" size={18} /></span>
          <div><strong>{tr('baskets')}</strong><small>Bir nechta treyderni birga nusxalash</small></div>
          <Icon name="chev" size={18} />
        </button>
        <button type="button" className="broker-row" onClick={() => setSegment('squads')}>
          <span className="ico"><Icon name="users" size={18} /></span>
          <div><strong>{tr('squads')}</strong><small>Do‘stlar bilan guruh bo‘lib nusxalash</small></div>
          <Icon name="chev" size={18} />
        </button>
      </section>

      <div className="warn-box">
        Treyder strategiyasi ogohlantirishsiz o‘zgarishi mumkin. Bitta treyderga barcha mablag‘ni qo‘ymang, bir nechtasiga taqsimlang.
      </div>
    </div>
  )
}
