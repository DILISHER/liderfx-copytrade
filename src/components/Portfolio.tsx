import { Icon } from './Icons'
import { Sparkline } from './Sparkline'
import { useT } from '../i18n'
import { money, pct } from '../utils/format'
import type { Basket, Copy, Squad, SquadJoin, Trader } from '../types'

interface Props {
  copies: Copy[]
  traders: Trader[]
  baskets: Basket[]
  squads: Squad[]
  joins: SquadJoin[]
  balance: number
  onOpenTrader: (t: Trader) => void
  onStop: (c: Copy) => void
  onStopBasket: (b: Basket) => void
  onLeaveSquad: (s: Squad) => void
  onTopUp: () => void
}

export function Portfolio({
  copies, traders, baskets, squads, joins, balance, onOpenTrader, onStop, onStopBasket, onLeaveSquad, onTopUp,
}: Props) {
  const tr = useT()
  const invested = copies.reduce((s, c) => s + c.allocated, 0)
  const current = copies.reduce((s, c) => s + c.equity, 0)
  const totalPnl = invested ? ((current - invested) / invested) * 100 : 0
  const netWorth = balance + current
  const equityCurve = [100, 100.4, 99.8, 101.2, 101.9, 101.4, 102.8, 103.1, 102.6, 104.2, 104.9, 104.4, 105.8 + totalPnl]

  const basketGroups = baskets
    .map((b) => {
      const items = copies.filter((c) => c.basketId === b.id)
      if (!items.length) return null
      const inv = items.reduce((s, c) => s + c.allocated, 0)
      const eq = items.reduce((s, c) => s + c.equity, 0)
      return { basket: b, items, invested: inv, equity: eq, pnl: inv ? ((eq - inv) / inv) * 100 : 0 }
    })
    .filter((g): g is NonNullable<typeof g> => g !== null)

  const soloCopies = copies.filter((c) => !c.basketId)

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('portfolio')}</h1>
          <p>Demo hisob · real pul ishtirok etmaydi</p>
        </div>
      </header>

      <div className="balance-card">
        <div className="balance-top">
          <span>Umumiy balans</span>
          <span className="demo-pill">{tr('demo').toUpperCase()}</span>
        </div>
        <div className="balance-value">${money(netWorth, 2)}</div>
        <div className={`balance-pnl ${totalPnl >= 0 ? 'up' : 'down'}`}>
          {pct(totalPnl)} kopiya daromadi
        </div>
        <Sparkline values={equityCurve} positive={totalPnl >= 0} id="portfolio" height={64} />
        <div className="balance-footer">
          <div><small>Erkin balans</small><strong>${money(balance, 2)}</strong></div>
          <div><small>Kopiyalarga ajratilgan</small><strong>${money(current, 2)}</strong></div>
        </div>
      </div>

      <button className="topup-btn" onClick={onTopUp}>
        <Icon name="plus" size={17} /> Demo balansni to'ldirish (+$1,000)
      </button>

      {basketGroups.length > 0 && (
        <>
          <div className="section-title-row"><h3>Basketlar ({basketGroups.length})</h3></div>
          <div className="card-list">
            {basketGroups.map((g) => (
              <div className="portfolio-basket" key={g.basket.id}>
                <div className="basket-head">
                  <div className="avatar sm" style={{ background: `${g.basket.color}22`, borderColor: `${g.basket.color}55` }}>
                    <span>{g.basket.emoji}</span>
                  </div>
                  <div className="basket-id">
                    <strong>{g.basket.name}</strong>
                    <small>{g.items.length} treyder</small>
                  </div>
                  <strong className={g.pnl >= 0 ? 'up' : 'down'}>{pct(g.pnl)}</strong>
                </div>
                <div className="portfolio-basket-members">
                  {g.items.map((c) => {
                    const t = traders.find((x) => x.id === c.traderId)!
                    return (
                      <span className="mini-chip" key={c.id}>
                        {t.avatar} {t.name.split(' ')[0]} · ${money(c.allocated)}
                      </span>
                    )
                  })}
                </div>
                <div className="copy-foot">
                  <span>Jami: ${money(g.equity, 2)}</span>
                  <button onClick={() => onStopBasket(g.basket)}>Basketni tugatish</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {joins.length > 0 && (
        <>
          <div className="section-title-row"><h3>Squadlarim ({joins.length})</h3></div>
          <div className="card-list">
            {joins.map((j) => {
              const s = squads.find((x) => x.id === j.squadId)
              if (!s) return null
              return (
                <div className="squad-join-row" key={j.id}>
                  <div className="avatar sm" style={{ background: `${s.color}22`, borderColor: `${s.color}55` }}>
                    <span>{s.emoji}</span>
                  </div>
                  <div className="basket-id">
                    <strong>{s.name}</strong>
                    <small>Hissangiz: ${money(j.amount)}</small>
                  </div>
                  <button onClick={() => onLeaveSquad(s)}>Chiqish</button>
                </div>
              )
            })}
          </div>
        </>
      )}

      <div className="section-title-row">
        <h3>Faol kopiyalar ({soloCopies.length})</h3>
      </div>

      {copies.length === 0 ? (
        <div className="empty-card">
          <div className="empty-icon"><Icon name="copy" size={26} /></div>
          <strong>Hali hech kimni kopiyalamayapsiz</strong>
          <p>Marketplacedan treyder, basket yoki squad tanlab demo rejimda kuzatib borishingiz mumkin.</p>
        </div>
      ) : (
        <div className="card-list">
          {soloCopies.map((c) => {
            const t = traders.find((x) => x.id === c.traderId)!
            return (
              <div className="copy-card" key={c.id}>
                <button className="copy-main" onClick={() => onOpenTrader(t)}>
                  <div className="avatar sm" style={{ background: `${t.color}22`, borderColor: `${t.color}55` }}>
                    <span>{t.avatar}</span>
                  </div>
                  <div className="copy-id">
                    <strong>{t.name}</strong>
                    <small>{c.startedAt} boshlangan{c.squadId ? ' · squad orqali' : ''}</small>
                  </div>
                  <div className="copy-nums">
                    <strong className={c.pnl >= 0 ? 'up' : 'down'}>{pct(c.pnl)}</strong>
                    <small>${money(c.equity, 2)}</small>
                  </div>
                </button>
                <div className="copy-bar">
                  <div className="copy-bar-fill" style={{ width: `${Math.min(100, Math.max(0, 50 + c.pnl * 2))}%` }} />
                </div>
                <div className="copy-foot">
                  <span>Ajratilgan: ${money(c.allocated)}</span>
                  <span className="guardian-chip" title="AI Risk Guardian chegarasi">
                    <Icon name="shield" size={12} /> {c.guardianEnabled ? `-${c.guardianStop}%` : 'off'}
                  </span>
                  <button onClick={() => onStop(c)}>To'xtatish</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
