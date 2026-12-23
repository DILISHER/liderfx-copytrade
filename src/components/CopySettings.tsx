import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icons'
import { listPublicTraders, normalizeBalance, setMt5AccountSettings, type Mt5Account, type PublicTrader } from '../backend'
import { BASKET_SQUAD } from '../features'

type LotMode = 'proportional' | 'fixed' | 'percent'

const MODE_LABEL: Record<LotMode, string> = {
  proportional: 'Balansga mos',
  fixed: 'Fix lot',
  percent: 'Foiz',
}

function hintFor(mode: LotMode, value: number) {
  if (mode === 'fixed') return `Har bir bitimda ${value || 0.01} lot ochiladi.`
  if (mode === 'percent') return `Har bir bitimda treyder lotining ${value || 0}% i ochiladi (100% = teng lot).`
  return 'Lot balanslar nisbati bo‘yicha hisoblanadi.'
}

export function CopySettings({ account, traderBalance, traderCurrency, traderAccounts, action, onSaved }: {
  account: Mt5Account
  traderBalance?: number | null
  traderCurrency?: string | null
  traderAccounts?: Mt5Account[]
  action?: ReactNode
  onSaved: () => void
}) {
  const [mode, setMode] = useState<LotMode>(account.lotMode)
  const [value, setValue] = useState(String(account.lotValue || (account.lotMode === 'fixed' ? 0.01 : 100)))
  const [maxLot, setMaxLot] = useState(String(account.maxLot || 5))
  // Treyder bu yerda tanlanmaydi (Treyderlar bo'limida tanlanadi).
  const selectedIds = account.followTraderIds ?? []
  const [weights, setWeights] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(account.followWeights ?? {}).map(([k, v]) => [k, String(v)])))
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [directory, setDirectory] = useState<PublicTrader[]>([])
  useEffect(() => {
    let cancelled = false
    listPublicTraders().then((items) => { if (!cancelled) setDirectory(items) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const save = async () => {
    setError('')
    setSaved('')
    const numericValue = Number(value)
    const numericMax = Number(maxLot)
    if (mode === 'fixed' && (!Number.isFinite(numericValue) || numericValue < 0.01)) {
      setError('Lot kamida 0.01 bo‘lishi kerak')
      return
    }
    if (mode === 'percent' && (!Number.isFinite(numericValue) || numericValue <= 0 || numericValue > 500)) {
      setError('Foiz 1-500 oralig‘ida bo‘lishi kerak')
      return
    }
    if (!Number.isFinite(numericMax) || numericMax < 0.01 || numericMax > 1000) {
      setError('Maksimal lot 0.01-1000 oralig‘ida bo‘lishi kerak')
      return
    }
    // Basket ulushi faqat proporsional rejimda va belgilangan treyderlar uchun.
    const followWeights: Record<string, number> = {}
    if (BASKET_SQUAD && mode === 'proportional') {
      for (const id of selectedIds) {
        if (!weights[id]?.trim()) continue
        const w = Number(weights[id])
        if (!Number.isFinite(w) || w < 1 || w > 100) { setError('Ulush 1 dan 100 gacha bo‘lishi kerak'); return }
        followWeights[id] = w
      }
      if (Object.values(followWeights).reduce((sum, w) => sum + w, 0) > 100) { setError('Ulushlar jami 100% dan oshmasin'); return }
    }
    setBusy(true)
    try {
      await setMt5AccountSettings(account.id, {
        lotMode: mode,
        lotValue: mode === 'proportional' ? 0 : numericValue,
        maxLot: numericMax,
        followWeights,
      })
      setSaved('Saqlandi. Agent 15 soniya ichida qo‘llaydi.')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sozlama saqlanmadi')
    } finally {
      setBusy(false)
    }
  }


  const mergedTraders = (() => {
    const byId = new Map<string, { id: string; label: string; balance: number | null; currency: string | null }>()
    for (const t of traderAccounts ?? []) {
      byId.set(t.id, { id: t.id, label: `${t.loginMasked} · ${t.server}`, balance: t.balance, currency: t.currency })
    }
    for (const t of directory) {
      if (byId.has(t.id)) continue
      const owner = t.ownerName ? ` · ${t.ownerName}` : ''
      byId.set(t.id, { id: t.id, label: `${t.loginMasked} · ${t.server}${owner}`, balance: t.balance, currency: t.currency })
    }
    return [...byId.values()]
  })()
  const primaryTrader = mergedTraders.find((t) => selectedIds.includes(t.id)) || null
  const effTraderBalance = traderBalance ?? primaryTrader?.balance ?? null
  const effTraderCurrency = traderCurrency ?? primaryTrader?.currency ?? null
  // Proporsional rejimda: treyder 1 lot ochsa, shu hisobda necha lot ochiladi.
  const ratio = effTraderBalance != null && effTraderBalance > 0 && account.balance != null
    ? normalizeBalance(account.balance, account.currency) / normalizeBalance(effTraderBalance, effTraderCurrency)
    : null

  return (
    <div className="ls">
      <div className="ls-row">
        <button type="button" className="ls-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="settings" size={17} />
          <span>
            <strong>Lot va riskni sozlash</strong>
            <small>{MODE_LABEL[mode]}{mode !== 'proportional' ? ` ${value}${mode === 'percent' ? '%' : ''}` : ''} · eng ko‘pi {maxLot} lot</small>
          </span>
          <b aria-hidden="true">{open ? '−' : '+'}</b>
        </button>
        {action}
      </div>

      {open && (
        <div className="ls-body">
          <p className="cfx-hint">Treyder bitimi hisobingizda necha lot bilan ochilishini shu yerda belgilaysiz.</p>
          <div className="seg seg-sm ls-modes" role="radiogroup" aria-label="Hajm rejimi">
            {(Object.keys(MODE_LABEL) as LotMode[]).map((key) => (
              <button key={key} type="button" role="radio" aria-checked={mode === key} className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>{MODE_LABEL[key]}</button>
            ))}
          </div>

          <div className="ls-fields">
            {mode !== 'proportional' && (
              <label className="cfx-field">
                <span>{mode === 'fixed' ? 'Lot (har bitim)' : 'Treyder lotidan, %'}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={mode === 'fixed' ? 0.01 : 1}
                  max={mode === 'fixed' ? 1000 : 500}
                  step={mode === 'fixed' ? 0.01 : 1}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </label>
            )}
            <label className="cfx-field">
              <span>Eng katta lot</span>
              <input type="number" inputMode="decimal" min={0.01} max={1000} step={0.01} value={maxLot} onChange={(e) => setMaxLot(e.target.value)} />
            </label>
          </div>

          <p className="cfx-hint">
            {mode === 'proportional' && ratio != null
              ? `Treyder 1 lot ochsa, sizda ≈ ${Math.max(0.01, Math.round(ratio * 100) / 100)} lot ochiladi.`
              : hintFor(mode, Number(value))}
          </p>

          {BASKET_SQUAD && mode === 'proportional' && selectedIds.length > 1 && (
            <>
              <div className="cfx-label">Basket: har treyderga ulush, %</div>
              <div className="cfx-grid" style={{ marginTop: 0 }}>
                {mergedTraders.filter((t) => selectedIds.includes(t.id)).map((t) => (
                  <label className="cfx-field" key={t.id}>
                    <span>{t.label}</span>
                    <input inputMode="decimal" placeholder="100" value={weights[t.id] ?? ''} onChange={(e) => setWeights((prev) => ({ ...prev, [t.id]: e.target.value }))} />
                  </label>
                ))}
              </div>
              <p className="cfx-hint">Masalan 60 va 40. Bo‘sh qolsa, shu treyder to‘liq balans bo‘yicha nusxalanadi.</p>
            </>
          )}

          {error && <p className="mt5-error">{error}</p>}
          {saved && <p className="mt5-ok">{saved}</p>}

          <button className="btn-primary block" type="button" disabled={busy} onClick={save} style={{ marginTop: 12 }}>
            {busy ? 'Saqlanmoqda…' : 'Sozlamani saqlash'}
          </button>
        </div>
      )}
    </div>
  )
}
