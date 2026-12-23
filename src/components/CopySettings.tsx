import { useEffect, useState } from 'react'
import { listPublicTraders, normalizeBalance, setMt5AccountSettings, type Mt5Account, type PublicTrader } from '../backend'
import { BASKET_SQUAD } from '../features'

type LotMode = 'proportional' | 'fixed' | 'percent'

const MODE_LABEL: Record<LotMode, string> = {
  proportional: 'Balansga mos (proporsional)',
  fixed: 'Belgilangan lot',
  percent: 'Treyder lotidan foiz',
}

function hintFor(mode: LotMode, value: number, balance: number | null, traderBalance: number | null, balanceCurrency?: string | null, traderCurrency?: string | null) {
  if (mode === 'fixed') return `Har bir bitimda ${value || 0.01} lot ochiladi.`
  if (mode === 'percent') return `Har bir bitimda treyder lotining ${value || 0}% i ochiladi (100% = teng lot).`
  const nb = normalizeBalance(balance, balanceCurrency)
  const ntb = normalizeBalance(traderBalance, traderCurrency)
  if (Number.isFinite(nb) && Number.isFinite(ntb) && ntb > 0) {
    const ratio = (nb / ntb) * 100
    return `Hajm treyder lotiga nisbatan ≈ ${ratio.toFixed(1)}% bo‘ladi (balansingiz / treyder balansi).`
  }
  return 'Hajm treyder loti × (sizning balansingiz / treyder balansi) qoidasi bilan hisoblanadi.'
}

export function CopySettings({ account, traderBalance, traderCurrency, traderAccounts, onSaved }: {
  account: Mt5Account
  traderBalance?: number | null
  traderCurrency?: string | null
  traderAccounts?: Mt5Account[]
  onSaved: () => void
}) {
  const [mode, setMode] = useState<LotMode>(account.lotMode)
  const [value, setValue] = useState(String(account.lotValue || (account.lotMode === 'fixed' ? 0.01 : 100)))
  const [maxLot, setMaxLot] = useState(String(account.maxLot || 5))
  // Treyder bu yerda tanlanmaydi (Treyderlar bo'limida tanlanadi).
  const selectedIds = account.followTraderIds ?? []
  const [weights, setWeights] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(account.followWeights ?? {}).map(([k, v]) => [k, String(v)])))
  const [busy, setBusy] = useState(false)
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
  return (
    <div className="cs2">
      <details className="cs2-details">
        <summary>
          <span>Lot va riskni sozlash</span>
          <small>{MODE_LABEL[mode]}{mode !== 'proportional' ? ` · ${value}${mode === 'percent' ? '%' : ' lot'}` : ''}</small>
        </summary>

        <div className="cs2-body">
          <label className="cfx-field">
            <span>Hajm rejimi</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as LotMode)}>
              {(Object.keys(MODE_LABEL) as LotMode[]).map((key) => (
                <option key={key} value={key}>{MODE_LABEL[key]}</option>
              ))}
            </select>
          </label>

          <div className="cfx-grid" style={{ marginTop: 0 }}>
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
              <span>Maksimal lot</span>
              <input type="number" inputMode="decimal" min={0.01} max={1000} step={0.01} value={maxLot} onChange={(e) => setMaxLot(e.target.value)} />
            </label>
          </div>

          <p className="cfx-hint" style={{ marginTop: 0 }}>{hintFor(mode, Number(value), account.balance, effTraderBalance, account.currency, effTraderCurrency)}</p>

          {mode === 'proportional' && account.balance != null && effTraderBalance != null && effTraderBalance > 0 && (
            <div className="note info" style={{ margin: '10px 0' }}>
              <span>⚖️</span>
              <span>
                Risk nisbati: <strong>{((normalizeBalance(account.balance, account.currency) / normalizeBalance(effTraderBalance, effTraderCurrency)) * 100).toFixed(1)}%</strong>.
                Treyder 1 lot ochsa, sizga ≈ {Math.max(0.01, Math.round((normalizeBalance(account.balance, account.currency) / normalizeBalance(effTraderBalance, effTraderCurrency)) * 100) / 100)} lot tushadi.
              </span>
            </div>
          )}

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
      </details>
      <p className="cfx-hint">Treyder bitimi hisobingizda qancha lot bilan ochilishini va eng katta lotni belgilaydi. O‘zgartirish uchun panelni bosing.</p>
    </div>
  )
}
