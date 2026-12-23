import { useState, type ReactNode } from 'react'
import { setMt5AccountSettings, type Mt5Account } from '../backend'

// Nusxa hajmi: hozircha faqat fix lot (har bitimda bir xil). Bitta ixcham qator.
export function CopySettings({ account, action, onSaved }: {
  account: Mt5Account
  action?: ReactNode
  onSaved: () => void
}) {
  const current = account.lotValue || 0.01
  const [lot, setLot] = useState(String(current))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const value = Number(lot)
  const dirty = value !== current

  const step = (delta: number) => setLot(String(Math.max(0.01, Math.round(((Number(lot) || 0) + delta) * 100) / 100)))

  const save = async () => {
    setError('')
    if (!Number.isFinite(value) || value < 0.01 || value > 500) { setError('Lot 0.01 dan 500 gacha bo‘lishi kerak'); return }
    setBusy(true)
    try {
      await setMt5AccountSettings(account.id, { lotMode: 'fixed', lotValue: value, maxLot: Math.max(account.maxLot || 5, value) })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lot saqlanmadi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ls">
      <div className="ls-row">
        <div className="ls-box">
          <span>Lot va riskni sozlash</span>
          <div className="ls-step">
            <button type="button" aria-label="Lotni kamaytirish" onClick={() => step(-0.01)}>−</button>
            <input type="number" inputMode="decimal" min={0.01} max={500} step={0.01} value={lot} onChange={(e) => setLot(e.target.value)} aria-label="Fix lot" />
            <button type="button" aria-label="Lotni oshirish" onClick={() => step(0.01)}>+</button>
          </div>
        </div>
        {dirty
          ? <button type="button" className="ls-save" aria-label="Lotni saqlash" disabled={busy} onClick={() => void save()}>✓</button>
          : action}
      </div>
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
