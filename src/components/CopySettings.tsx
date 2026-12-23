import { useState, type ReactNode } from 'react'
import { normalizeBalance, setMt5AccountSettings, type Mt5Account } from '../backend'

// Nusxa hajmi: fix lot (doim bir xil) yoki avto lot (har N dollar balansga 0.01).
type Mode = 'fixed' | 'step'

export function CopySettings({ account, action, onSaved }: {
  account: Mt5Account
  action?: ReactNode
  onSaved: () => void
}) {
  const savedMode: Mode = account.lotMode === 'step' ? 'step' : 'fixed'
  const savedValue = account.lotValue || 0.01
  const [mode, setMode] = useState<Mode>(savedMode)
  const [lot, setLot] = useState(String(savedMode === 'fixed' ? savedValue : 0.01))
  const [per, setPer] = useState(String(savedMode === 'step' ? savedValue : 500))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const value = Number(mode === 'fixed' ? lot : per)
  const dirty = mode !== savedMode || value !== savedValue

  const balance = normalizeBalance(account.balance, account.currency)
  const autoLot = balance > 0 && value > 0 ? Math.max(0.01, Math.floor(balance / value + 1e-9) / 100) : null

  const change = (delta: number) => {
    if (mode === 'fixed') setLot(String(Math.max(0.01, Math.round(((Number(lot) || 0) + delta * 0.01) * 100) / 100)))
    else setPer(String(Math.max(50, (Number(per) || 0) + delta * 100)))
  }

  const save = async () => {
    setError('')
    if (mode === 'fixed' && !(value >= 0.01 && value <= 500)) { setError('Lot 0.01 dan 500 gacha bo‘lishi kerak'); return }
    if (mode === 'step' && !(value >= 50)) { setError('Summa kamida $50 bo‘lishi kerak'); return }
    setBusy(true)
    try {
      const maxLot = mode === 'fixed' ? Math.max(account.maxLot || 5, value) : account.maxLot || 5
      await setMt5AccountSettings(account.id, { lotMode: mode, lotValue: value, maxLot })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lot saqlanmadi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ls">
      <div className="ls-head">
        <span>Lot va riskni sozlash</span>
        <div className="ls-modes" role="radiogroup" aria-label="Lot turi">
          {([['fixed', 'Fix lot'], ['step', 'Avto lot']] as const).map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={mode === key} className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="ls-row">
        <div className="ls-box">
          <span>{mode === 'fixed' ? 'Har bitimga' : 'Har shu $ ga 0.01'}</span>
          <div className="ls-step">
            <button type="button" aria-label="Kamaytirish" onClick={() => change(-1)}>−</button>
            <input type="number" inputMode="decimal" value={mode === 'fixed' ? lot : per} onChange={(e) => (mode === 'fixed' ? setLot : setPer)(e.target.value)} aria-label={mode === 'fixed' ? 'Fix lot' : 'Balans qadami, $'} />
            <button type="button" aria-label="Oshirish" onClick={() => change(1)}>+</button>
          </div>
        </div>
        {dirty
          ? <button type="button" className="ls-save" aria-label="Saqlash" disabled={busy} onClick={() => void save()}>✓</button>
          : action}
      </div>
      {mode === 'step' && <p className="ls-note">{autoLot == null ? 'Balans kelgach lot hisoblanadi.' : `Hozir har bitim ${Math.min(autoLot, account.maxLot || 5)} lot bilan ochiladi.`}</p>}
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
