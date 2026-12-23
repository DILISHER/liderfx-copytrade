import { useState, type ReactNode } from 'react'
import { setMt5ChartTheme, type ChartTheme, type Mt5Account } from '../backend'

// Treyder o'z MT5 grafigi ko'rinishini tanlaydi: skrinshotlar va ilovadagi grafik shu ranglarda chiqadi.
// MT5 ranglari telefonda saqlanadi, serverdan o'qib bo'lmaydi.
const PRESETS: { key: string; name: string; theme: ChartTheme }[] = [
  { key: 'day', name: 'Kunduzgi', theme: { bg: '#ffffff', up: '#1e88ff', upBody: '#1e88ff', down: '#f0453a', downBody: '#f0453a' } },
  { key: 'night', name: 'Tungi', theme: { bg: '#000000', up: '#2f86f6', upBody: '#2f86f6', down: '#ef4a41', downBody: '#ef4a41' } },
  { key: 'green', name: 'Yashil-qora', theme: { bg: '#000000', up: '#00ff00', upBody: '#000000', down: '#00ff00', downBody: '#ffffff' } },
  { key: 'mono', name: 'Oq-qora', theme: { bg: '#ffffff', up: '#000000', upBody: '#ffffff', down: '#000000', downBody: '#000000' } },
]

const same = (a: ChartTheme, b: ChartTheme) => (Object.keys(a) as (keyof ChartTheme)[]).every((k) => a[k] === b[k])

function Sample({ theme }: { theme: ChartTheme }) {
  const candle = (x: number, y: number, h: number, up: boolean) => (
    <g stroke={up ? theme.up : theme.down} fill={up ? theme.upBody : theme.downBody}>
      <line x1={x} x2={x} y1={y - 4} y2={y + h + 4} />
      <rect x={x - 3} y={y} width={6} height={h} />
    </g>
  )
  return (
    <svg viewBox="0 0 56 34" aria-hidden="true" style={{ background: theme.bg }}>
      {candle(10, 14, 12, false)}{candle(22, 12, 9, true)}{candle(34, 8, 12, true)}{candle(46, 9, 10, false)}
    </svg>
  )
}

export function ChartLook({ account, action, onSaved }: { account: Mt5Account; action?: ReactNode; onSaved: () => void }) {
  const saved = account.chartTheme ?? null
  const savedName = !saved ? 'Standart' : PRESETS.find((p) => same(p.theme, saved))?.name ?? 'O‘zingizniki'
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<ChartTheme>(saved ?? PRESETS[1].theme)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dirty = touched && (!saved || !same(draft, saved))

  const pick = (theme: ChartTheme) => { setDraft(theme); setTouched(true) }
  const save = async () => {
    setError('')
    setBusy(true)
    try {
      await setMt5ChartTheme(account.id, draft)
      onSaved()
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlanmadi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ls">
      <div className="ls-row">
        <button type="button" className="ls-line" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>Grafik ko‘rinishi</span>
          <em>{savedName} <i aria-hidden="true">{open ? '▴' : '▾'}</i></em>
        </button>
        {action}
      </div>
      {open && (
        <div className="ls-open">
          <span className="ls-label">Telefoningizdagi MT5 ko‘rinishini tanlang</span>
          <div className="cl-grid" role="radiogroup" aria-label="Grafik ko‘rinishi">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" role="radio" aria-checked={(touched || !!saved) && same(p.theme, draft)} onClick={() => pick(p.theme)}>
                <Sample theme={p.theme} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
          <span className="ls-label">yoki ranglarni o‘zingiz qo‘ying</span>
          <div className="cl-colors">
            <label><input type="color" value={draft.bg} onChange={(e) => pick({ ...draft, bg: e.target.value })} />Fon</label>
            <label><input type="color" value={draft.up} onChange={(e) => pick({ ...draft, up: e.target.value, upBody: e.target.value })} />O‘suvchi sham</label>
            <label><input type="color" value={draft.down} onChange={(e) => pick({ ...draft, down: e.target.value, downBody: e.target.value })} />Tushuvchi sham</label>
          </div>
          <p className="ls-note">Bitim skrinshotlari va sizni nusxalayotganlardagi grafik shu ranglarda chiqadi.</p>
          {dirty && <button type="button" className="ls-save" disabled={busy} onClick={() => void save()}>Saqlash</button>}
        </div>
      )}
      {error && <p className="mt5-error">{error}</p>}
    </div>
  )
}
