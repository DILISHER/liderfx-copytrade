import { useState } from 'react'
import { Icon } from './Icons'
import { money } from '../utils/format'

interface Props {
  title: string
  subtitle: string
  emoji?: string
  color?: string
  meta?: { label: string; value: string }[]
  min: number
  balance: number
  confirmLabel: string
  guardian?: { enabled: boolean; stop: number }
  onGuardianChange?: (g: { enabled: boolean; stop: number }) => void
  onClose: () => void
  onConfirm: (amount: number) => void
}

export function AmountModal({
  title, subtitle, emoji, color = '#4a9eff', meta = [], min, balance, confirmLabel,
  guardian = { enabled: true, stop: 10 }, onGuardianChange, onClose, onConfirm,
}: Props) {
  const [amount, setAmount] = useState(String(min))
  const value = Number(amount)
  const tooSmall = value < min
  const tooBig = value > balance
  const valid = value > 0 && !tooSmall && !tooBig

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          {emoji && (
            <div className="avatar sm" style={{ background: `${color}22`, borderColor: `${color}55` }}>
              <span>{emoji}</span>
            </div>
          )}
          <div>
            <strong>{title}</strong>
            <small>{subtitle}</small>
          </div>
          <button className="modal-close" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>

        <h3>Summani kiriting</h3>
        <p className="modal-sub">Demo hisobingizdan ajratiladi. Haqiqiy pul ishtirok etmaydi.</p>

        <div className={`amount-input ${!valid && amount ? 'invalid' : ''}`}>
          <span>$</span>
          <input
            type="number"
            inputMode="decimal"
            value={amount}
            min={min}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </div>
        <div className="amount-hint">
          <span>Min: ${min}</span>
          <span>Mavjud: ${money(balance)}</span>
        </div>
        {tooSmall && <div className="amount-error">Minimal summa ${min}</div>}
        {tooBig && <div className="amount-error">Balansingiz yetarli emas</div>}

        {onGuardianChange && (
          <div className="guardian-box">
            <div className="guardian-head">
              <span><Icon name="shield" size={16} /> AI Risk Guardian</span>
              <input
                type="checkbox"
                className="oc-switch"
                checked={guardian.enabled}
                onChange={() => onGuardianChange({ ...guardian, enabled: !guardian.enabled })}
              />
            </div>
            {guardian.enabled ? (
              <>
                <p>Yo'qotish chegarasiga yetganda kopiya avtomatik to'xtatiladi.</p>
                <div className="guardian-levels">
                  {[5, 10, 15, 20].map((n) => (
                    <button
                      key={n}
                      className={guardian.stop === n ? 'active' : ''}
                      onClick={() => onGuardianChange({ ...guardian, stop: n })}
                    >
                      -{n}%
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="guardian-off">Guardian o'chirilgan — kopiya nazoratsiz davom etadi.</p>
            )}
          </div>
        )}

        {meta.length > 0 && (
          <div className="modal-summary">
            {meta.map((m) => (
              <div key={m.label}><small>{m.label}</small><strong>{m.value}</strong></div>
            ))}
          </div>
        )}

        <button className="btn-primary modal-confirm" disabled={!valid} onClick={() => onConfirm(value)}>
          <Icon name="send" size={16} /> {confirmLabel}
        </button>
        <button className="modal-cancel" onClick={onClose}>Bekor qilish</button>
      </div>
    </div>
  )
}
