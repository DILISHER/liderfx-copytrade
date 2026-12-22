import { useEffect, useState } from 'react'
import { getBackendSession, listPropProofs, sendPropProof, waitForBackendSession, type PropProof } from '../backend'
import { Icon } from './Icons'
import { TraderTip } from './TraderTip'

const STATUS = { pending: 'Tekshirilmoqda', approved: 'Tasdiqlangan', rejected: 'Rad etilgan' }

// Rasm kichraytiriladi (1600px), PDF o'zgarishsiz yuboriladi.
async function encode(file: File): Promise<{ type: string; data: string }> {
  let blob: Blob = file
  if (file.type.startsWith('image/')) {
    const img = await createImageBitmap(file)
    const k = Math.min(1, 1600 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * k)
    canvas.height = Math.round(img.height * k)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Rasm o‘qilmadi'))), 'image/jpeg', 0.85))
  }
  if (blob.size > 5 * 1024 * 1024) throw new Error('Fayl 5 MB dan oshmasin')
  const url = await new Promise<string>((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.readAsDataURL(blob) })
  return { type: blob.type, data: url.slice(url.indexOf(',') + 1) }
}

export function PropProofs() {
  const [list, setList] = useState<PropProof[]>([])
  const [firm, setFirm] = useState('')
  const [phase, setPhase] = useState('phase1')
  const [size, setSize] = useState('')
  const [hasPayout, setHasPayout] = useState(false)
  const [payout, setPayout] = useState('')
  const [certificate, setCertificate] = useState<File | null>(null)
  const [proof, setProof] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    if (!getBackendSession()) await waitForBackendSession(8000)
    if (getBackendSession()) await listPropProofs().then(setList).catch(() => {})
  }
  useEffect(() => { void load() }, [])

  const submit = async () => {
    setError(''); setMessage('')
    if (!certificate || (hasPayout && !proof)) { setError('Fayllarni yuklang'); return }
    setBusy(true)
    try {
      await sendPropProof({ firm, phase, accountSize: Number(size), hasPayout, payout: Number(payout), certificate: await encode(certificate), payoutProof: hasPayout && proof ? await encode(proof) : null })
      setMessage('Yuborildi. Tasdiqlangach profilingizda ko‘rinadi.')
      setFirm(''); setSize(''); setPayout(''); setCertificate(null); setProof(null)
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Yuborilmadi') }
    setBusy(false)
  }

  const picker = (label: string, value: File | null, onPick: (f: File | null) => void) => (
    <label className="cfx-field">
      <span>{label} (rasm yoki PDF)</span>
      <input type="file" accept="image/*,application/pdf" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
      {value && <em>✓ {value.name}</em>}
    </label>
  )

  return (
    <div className="screen">
      <section className="panel prop-form">
        <h3 className="st-title"><Icon name="trophy" size={16} /> Prop natijasini tasdiqlash</h3>
        <TraderTip />
        <label className="cfx-field"><span>Prop kompaniya</span><input value={firm} onChange={(e) => setFirm(e.target.value)} placeholder="FTMO" /></label>
        <div className="segmented">
          {([['phase1', '1-bosqich'], ['phase2', '2-bosqich'], ['funded', 'Funded']] as const).map(([id, label]) => (
            <button type="button" key={id} className={phase === id ? 'active' : ''} aria-pressed={phase === id} onClick={() => setPhase(id)}>{label}</button>
          ))}
        </div>
        <label className="cfx-field"><span>Hisob hajmi, $</span><input inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value.replace(/\D/g, ''))} placeholder="10000" /></label>
        {picker('Sertifikat', certificate, setCertificate)}
        <label className="st-check"><input type="checkbox" checked={hasPayout} onChange={(e) => setHasPayout(e.target.checked)} /> Pul yechib olganman</label>
        {hasPayout && (
          <>
            <label className="cfx-field"><span>Yechilgan summa, $</span><input inputMode="numeric" value={payout} onChange={(e) => setPayout(e.target.value.replace(/\D/g, ''))} /></label>
            {picker('Pul yechilgani isboti', proof, setProof)}
          </>
        )}
        <button type="button" className="btn-primary block" disabled={busy} onClick={() => void submit()}>{busy ? 'Yuborilmoqda…' : 'Tekshiruvga yuborish'}</button>
        {message && <p className="mt5-ok">{message}</p>}
        {error && <p className="mt5-error">{error}</p>}
      </section>
      {list.length > 0 && (
        <section className="panel">
          {list.map((p) => (
            <div className="sec-row" key={p.id}>
              <span className={`sec-dot ${p.status === 'approved' ? 'ok' : ''}`}><Icon name={p.status === 'approved' ? 'check' : 'history'} size={14} /></span>
              <div><strong>{p.firm} · {p.phase}</strong><small>{STATUS[p.status]}</small></div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
