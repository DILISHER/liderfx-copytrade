import { useEffect, useState } from 'react'
import { listPublicTraders, normalizeBalance, setMt5AccountPaused, setMt5AccountSettings, type Mt5Account, type PublicTrader } from '../backend'

type LotMode = 'proportional' | 'fixed' | 'percent'

const MODE_LABEL: Record<LotMode, string> = {
  proportional: 'Balansga mos (proporsional)',
  fixed: 'Belgilangan lot',
  percent: 'Treyder lotidan foiz',
}

function formatMoney(value: number | null | undefined, currency: string | null | undefined) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const rounded = Number(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
  return `${rounded} ${currency || ''}`.trim()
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
  const [selectedIds, setSelectedIds] = useState<string[]>(account.followTraderIds ?? [])
  const [paused, setPaused] = useState(Boolean(account.paused))
  const [pauseBusy, setPauseBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [directory, setDirectory] = useState<PublicTrader[]>([])
  useEffect(() => {
    let cancelled = false
    listPublicTraders().then((items) => { if (!cancelled) setDirectory(items) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const togglePause = async () => {
    const next = !paused
    setPauseBusy(true)
    setError('')
    setSaved('')
    try {
      await setMt5AccountPaused(account.id, next)
      setPaused(next)
      setSaved(next ? 'Pauza yoqildi. Agent 15 soniya ichida qo‘llaydi.' : 'Pauza o‘chirildi. Agent 15 soniya ichida qo‘llaydi.')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pauza o‘zgartirilmadi')
    } finally {
      setPauseBusy(false)
    }
  }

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
    setBusy(true)
    try {
      await setMt5AccountSettings(account.id, {
        lotMode: mode,
        lotValue: mode === 'proportional' ? 0 : numericValue,
        maxLot: numericMax,
        followTraderIds: selectedIds,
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
  const primaryTrader = mergedTraders.find((t) => selectedIds.includes(t.id)) || mergedTraders[0] || null
  const effTraderBalance = traderBalance ?? primaryTrader?.balance ?? null
  const effTraderCurrency = traderCurrency ?? primaryTrader?.currency ?? null
  return (
    <div className="copy-settings">
      <div className="copy-settings-head">
        <strong>Nusxa hajmi va risk</strong>
        <span className="copy-settings-balance">Balans: {formatMoney(account.balance, account.currency)}</span>
      </div>

      <label className="copy-pause-row">
        <input type="checkbox" checked={paused} disabled={pauseBusy} onChange={() => void togglePause()} />
        <span>⏸ Pauza — nusxalash to'xtatilgan</span>
      </label>
      {paused && (
        <small className="copy-settings-hint">
          Pauza paytida yangi bitimlar ochilmaydi va mavjud nusxalar o‘zgarmaydi. SAVE tugmasi ishlayveradi.
          Pauzadan keyin yetishmayotgan nusxalar hozirgi narxda ochiladi.
        </small>
      )}

      <div className="copy-settings-grid">
        <label>Hajm rejimi
          <select value={mode} onChange={(e) => setMode(e.target.value as LotMode)}>
            {(Object.keys(MODE_LABEL) as LotMode[]).map((key) => (
              <option key={key} value={key}>{MODE_LABEL[key]}</option>
            ))}
          </select>
        </label>

        {mode !== 'proportional' && (
          <label>{mode === 'fixed' ? 'Lot (har bitim)' : 'Treyder lotidan, %'}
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

        <label>Maksimal lot
          <input
            type="number"
            inputMode="decimal"
            min={0.01}
            max={1000}
            step={0.01}
            value={maxLot}
            onChange={(e) => setMaxLot(e.target.value)}
          />
        </label>
      </div>

      <p className="copy-settings-hint">{hintFor(mode, Number(value), account.balance, effTraderBalance, account.currency, effTraderCurrency)}</p>

      {mode === 'proportional' && account.balance != null && effTraderBalance != null && effTraderBalance > 0 && (
        <p className="copy-settings-risk">
          Risk nisbati: <strong>{((normalizeBalance(account.balance, account.currency) / normalizeBalance(effTraderBalance, effTraderCurrency)) * 100).toFixed(1)}%</strong>
          {' '}— treyder 1 lot ochsa, sizga ≈ {Math.max(0.01, Math.round((normalizeBalance(account.balance, account.currency) / normalizeBalance(effTraderBalance, effTraderCurrency)) * 100) / 100)} lot tushadi.
        </p>
      )}

      {mergedTraders.length > 0 && (
        <div className="copy-follow">
          <span className="copy-follow-title">Qaysi treyderlarni kuzatish</span>
          {mergedTraders.map((t) => (
            <label key={t.id} className="copy-follow-row">
              <input
                type="checkbox"
                checked={selectedIds.includes(t.id)}
                onChange={() => setSelectedIds((prev) => (prev.includes(t.id) ? prev.filter((x) => x !== t.id) : [...prev, t.id]))}
              />
              <span>{t.label}</span>
              <small>{formatMoney(t.balance, t.currency)}</small>
            </label>
          ))}
          <small className="copy-settings-hint">
            {selectedIds.length === 0 ? 'Hech biri belgilanmagan — barcha treyderlar kuzatiladi.' : `${selectedIds.length} ta treyder tanlandi.`}
          </small>
        </div>
      )}

      {error && <p className="mt5-error">{error}</p>}
      {saved && <p className="mt5-ok">{saved}</p>}

      <button className="btn-primary" type="button" disabled={busy} onClick={save}>
        {busy ? 'Saqlanmoqda...' : 'Hajm sozlamasini saqlash'}
      </button>
    </div>
  )
}
