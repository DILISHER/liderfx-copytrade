import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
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

// Risk darajasi: spidometr (past — chapda, o'rtacha — o'rtada, yuqori — o'ngda). Faqat mavjud daraja ko'rsatiladi.
export function RiskMeter({ level }: { level: Trader['risk'] }) {
  const n = level === 'low' ? 1 : level === 'medium' ? 2 : 3
  const [x, y] = level === 'low' ? [4.8, 8.6] : level === 'medium' ? [9, 5.6] : [13.2, 8.6]
  return (
    <svg className={`rk-gauge ${level}`} width="18" height="13" viewBox="0 0 18 13" fill="none" strokeLinecap="round" aria-hidden="true">
      <path d="M2 11a7 7 0 0 1 14 0" stroke="var(--border)" strokeWidth="2.4" />
      <path d="M2 11a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="2.4" pathLength={3} strokeDasharray={`${n} 3`} />
      <path d={`M9 11L${x} ${y}`} stroke="currentColor" strokeWidth="1.6" />
      <circle cx="9" cy="11" r="1.6" fill="currentColor" />
    </svg>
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
          <div className="tc-handle">{t.traderLevel ? `${t.traderLevel} · ` : ''}{compact(t.followers)} obunachi</div>
        </div>
        <div className="cfx-roi">
          <strong className={positive ? 'up' : 'down'}>{pct(t.roi30d)}</strong>
          <small>ROI 30k</small>
        </div>
      </button>

      <div className="cfx-metrics">
        <div><small>Drawdown<InfoTip term="drawdown" /></small><b>{t.maxDrawdown}%</b></div>
        <div><small>G‘alaba<InfoTip term="win" /></small><b>{t.winRate}%</b></div>
        <div>
          <small>Risk<InfoTip term="risk" /></small>
          <span className="risk-line"><RiskMeter level={t.risk} /><b>{tr(t.risk)}</b></span>
        </div>
      </div>

      <button type="button" className={copied ? 'btn-outline block' : 'btn-primary block'} onClick={() => onOpen(t)}>
        {copied ? 'Nusxalanmoqda · boshqarish' : 'Profilni ochish'}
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
        <div className="tc-handle">{t.specialties[0] ?? ''}</div>
      </div>
      <div className="cfx-row-spark"><Sparkline values={t.equity} positive={positive} id={`row-${t.id}`} height={28} fill={false} /></div>
      <strong className={positive ? 'up' : 'down'} style={{ minWidth: 52, textAlign: 'right' }}>{pct(t.roi30d)}</strong>
    </button>
  )
}
