import { Icon } from './Icons'
import { Sparkline } from './Sparkline'
import { compact, pct } from '../utils/format'
import { useT } from '../i18n'
import type { Trader } from '../types'

interface Props {
  trader: Trader
  copied: boolean
  onOpen: (t: Trader) => void
}

function Avatar({ t, size = 42 }: { t: Trader; size?: number }) {
  return (
    <div className="avatar" style={{ width: size, height: size, background: `${t.color}22`, borderColor: `${t.color}55` }}>
      <span>{t.avatar}</span>
    </div>
  )
}

// CopyFX: Treyderlar ro'yxatidagi karta — ROI, asosiy ko'rsatkichlar va "Nusxalash".
export function TraderCard({ trader: t, copied, onOpen }: Props) {
  const tr = useT()
  const positive = t.roi30d >= 0
  return (
    <div className="trader-card cfx-card">
      <button type="button" className="cfx-card-top" onClick={() => onOpen(t)}>
        <Avatar t={t} />
        <div className="tc-id">
          <div className="tc-name">
            {t.name}
            {t.verified && <span className="verified"><Icon name="check" size={11} /></span>}
          </div>
          <div className="tc-handle">{t.traderLevel ?? t.handle} · {compact(t.followers)} obunachi</div>
        </div>
        <div className="cfx-roi">
          <strong className={positive ? 'up' : 'down'}>{pct(t.roi30d)}</strong>
          <small>ROI 30k</small>
        </div>
      </button>

      <div className="cfx-metrics">
        <div><small>Drawdown</small><b>{t.maxDrawdown}%</b></div>
        <div><small>G‘alaba</small><b>{t.winRate}%</b></div>
        <div><small>Risk</small><span className={`risk risk-${t.risk}`}>{tr(t.risk)}</span></div>
      </div>

      <button type="button" className={copied ? 'btn-outline block' : 'btn-primary block'} onClick={() => onOpen(t)}>
        {copied ? 'Nusxalanmoqda · boshqarish' : 'Nusxalash'}
      </button>
    </div>
  )
}

// CopyFX: Asosiy ekrandagi ixcham qator.
export function TraderRow({ trader: t, onOpen }: { trader: Trader; onOpen: (t: Trader) => void }) {
  const positive = t.roi30d >= 0
  return (
    <button type="button" className="cfx-row" onClick={() => onOpen(t)}>
      <Avatar t={t} size={38} />
      <div className="tc-id">
        <div className="tc-name">{t.name}</div>
        <div className="tc-handle">{t.specialties[0] ?? t.handle}</div>
      </div>
      <div className="cfx-row-spark"><Sparkline values={t.equity} positive={positive} id={`row-${t.id}`} height={28} fill={false} /></div>
      <strong className={positive ? 'up' : 'down'} style={{ minWidth: 52, textAlign: 'right' }}>{pct(t.roi30d)}</strong>
    </button>
  )
}
