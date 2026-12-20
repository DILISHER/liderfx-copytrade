import { useState } from 'react'

// Demo / Real almashtirgich. Real rejimga o'tishdan oldin aniq tasdiq so'raladi.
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
      <div className="seg" role="tablist" aria-label="Hisob turi">
        <button type="button" role="tab" className={tradingMode === 'demo' ? 'active' : ''} aria-selected={tradingMode === 'demo'} onClick={() => pick('demo')}>Demo hisob</button>
        <button type="button" role="tab" className={tradingMode === 'live' ? 'active live' : ''} aria-selected={tradingMode === 'live'} onClick={() => pick('live')}>Real hisob</button>
      </div>
      {confirmLive && (
        <div className="modal-backdrop" onClick={() => setConfirmLive(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>⚠️ Real hisobga o‘tish</h3>
            <p className="modal-sub">Real hisoblar haqiqiy pul bilan savdo qiladi va yo‘qotish mumkin. Demo hisoblar bu rejimda ko‘rinmaydi. Davom etasizmi?</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => { onTradingModeChange('live'); setConfirmLive(false) }}>Ha, Real</button>
              <button type="button" className="btn-outline" style={{ flex: 1 }} onClick={() => setConfirmLive(false)}>Yo‘q, Demo qoladi</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
