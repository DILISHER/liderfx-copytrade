import { useState } from 'react'

export function TradingModeSwitch({ tradingMode, onTradingModeChange }: {
  tradingMode: 'demo' | 'live'
  onTradingModeChange: (m: 'demo' | 'live') => void
}) {
  const [confirmLive, setConfirmLive] = useState(false)
  const pick = (m: 'demo' | 'live') => {
    if (m === tradingMode) return
    if (m === 'live') { setConfirmLive(true); return }
    onTradingModeChange('demo')
  }
  return (
    <>
      <div className="mode-switch inline" role="tablist" aria-label="Trading mode">
        <button type="button" className={tradingMode === 'demo' ? 'active' : ''} aria-pressed={tradingMode === 'demo'} onClick={() => pick('demo')}>Demo</button>
        <button type="button" className={tradingMode === 'live' ? 'active live' : ''} aria-pressed={tradingMode === 'live'} onClick={() => pick('live')}>Live</button>
      </div>
      {confirmLive && (
        <div className="modal-backdrop" onClick={() => setConfirmLive(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>⚠️ Live rejimga o‘tish</h3>
            <p className="modal-sub">Live hisoblar haqiqiy pul bilan savdo qiladi. Demo hisoblar bu rejimda ko‘rinmaydi. Davom etasizmi?</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => { onTradingModeChange('live'); setConfirmLive(false) }}>Ha, Live</button>
              <button type="button" className="btn-outline" style={{ flex: 1 }} onClick={() => setConfirmLive(false)}>Yo‘q, Demo qoladi</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
