import { useCallback, useEffect, useRef, useState } from 'react'
import { sendPinCode, verifyPinCode } from '../backend'
import { checkPin, faceIdOn, removePin, unlockWithFaceId } from '../utils/lock'
import { Icon } from './Icons'

export function PinInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="cfx-field">
      <span>{label}</span>
      <input className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="••••" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </label>
  )
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const fails = useRef(0)
  const [wait, setWait] = useState(false)
  const face = faceIdOn()

  const tryFace = useCallback(() => { void unlockWithFaceId().then((ok) => { if (ok) onUnlock() }) }, [onUnlock])
  useEffect(() => { if (face) tryFace() }, [face, tryFace])

  const enter = async (v: string) => {
    setPin(v)
    setError('')
    if (v.length < 4) return
    if (await checkPin(v)) { onUnlock(); return }
    setPin('')
    fails.current++
    if (fails.current % 5 === 0) {
      setWait(true)
      setError('5 marta xato. 30 soniya kuting.')
      window.setTimeout(() => { setWait(false); setError('') }, 30000)
    } else setError('PIN noto‘g‘ri')
  }

  const forgot = async () => {
    setError('')
    try { await sendPinCode(); setCode('') } catch (e) { setError(e instanceof Error ? e.message : 'Kod yuborilmadi') }
  }
  const confirm = async () => {
    try { await verifyPinCode(code ?? ''); removePin(); onUnlock() } catch (e) { setError(e instanceof Error ? e.message : 'Kod tekshirilmadi') }
  }

  return (
    <div className="lock">
      <Icon name="lock" size={34} />
      <h2>CopyLider qulflangan</h2>
      {code === null ? (
        <>
          {!wait && <PinInput value={pin} onChange={(v) => void enter(v)} label="PIN-kodni kiriting" />}
          {face && <button type="button" className="btn-outline block" onClick={tryFace}>Face ID bilan ochish</button>}
          <button type="button" className="link-btn" onClick={() => void forgot()}>PIN-kodni unutdingizmi?</button>
        </>
      ) : (
        <>
          <label className="cfx-field">
            <span>Botga yuborilgan 6 xonali kod</span>
            <input className="pin-input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="button" className="btn-primary block" disabled={code.length !== 6} onClick={() => void confirm()}>PIN-kodni o‘chirish</button>
          <button type="button" className="link-btn" onClick={() => setCode(null)}>Orqaga</button>
        </>
      )}
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
