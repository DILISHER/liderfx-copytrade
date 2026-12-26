import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { NOTE_MAX, type TradeNote } from '../utils/tradeNotes'
import { money } from '../utils/format'
import { TradeChat } from './TradeChat'

// Bitta bitim kartasi (ochiq yoki yopiq). Bosilsa tafsilot va izoh maydoni ochiladi.
// Tarix va Jurnalda bir xil ishlatiladi.

export interface TradeView {
  key: string
  open: boolean
  symbol: string
  buy: boolean
  volume: number
  entry: number
  exit?: number | null
  profit: number
  role: 'trader' | 'copier' | null
  account: string
  isCopy?: boolean
  ticket: number
  openedAt?: number | null
  closedAt?: number | null
  sl?: number
  tp?: number
  cause?: string
  own?: boolean
  late?: number
}

export const OWN_STOPS_WARNING = 'SL/TP ni o‘zingiz o‘zgartirgansiz. Treyder yopsa, sizniki yopilmaydi. Natija statistikangizga ta’sir qiladi.'

// Narx: ortiqcha kasr xonalarisiz (1.0859999 -> 1.086), ko'pi bilan 5 xona.
const px = (v: number) => String(Number(Number(v).toFixed(5)))
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${money(Math.abs(v), 2)}`
const dt = (ms?: number | null) => (ms ? new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')

export function TradeCard({ t, note, chats, onSave }: { t: TradeView; note?: TradeNote; chats?: number; onSave: (key: string, text: string) => void }) {
  const [openCard, setOpenCard] = useState(false)
  const [draft, setDraft] = useState(note?.text ?? '')
  const [justSaved, setJustSaved] = useState(false)
  useEffect(() => { setDraft(note?.text ?? '') }, [note?.text])

  const dirty = draft.trim() !== (note?.text ?? '')
  const who = t.role === 'trader' ? 'Treyder' : t.role === 'copier' ? 'Nusxalovchi' : null

  const submit = () => {
    onSave(t.key, draft)
    setJustSaved(true)
    window.setTimeout(() => setJustSaved(false), 1800)
  }

  const noteBox = (
    <>
          <label className="tcard-note">
            <span className="cfx-label" style={{ marginBottom: 6 }}>
              Mening izohim (faqat o‘zingizga ko‘rinadi)
              <InfoTip term="journal" />
            </span>
            <textarea
              value={draft}
              maxLength={NOTE_MAX}
              rows={3}
              placeholder="Nega kirdim? Nima o‘rgandim? Keyingi safar nimani o‘zgartiraman?"
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div className="tcard-note-foot">
            <small>{draft.length}/{NOTE_MAX}{note ? ` · saqlangan ${dt(note.ts)}` : ''}</small>
            <div className="tcard-btns">
              {note && (
                <button type="button" className="btn-small outline neutral" onClick={() => { onSave(t.key, ''); setDraft('') }}>O‘chirish</button>
              )}
              <button type="button" className="btn-small" disabled={!dirty} onClick={submit}>
                {justSaved ? '✓ Saqlandi' : 'Izohni saqlash'}
              </button>
            </div>
          </div>
    </>
  )

  return (
    <div className={`tcard ${openCard ? 'on' : ''}`}>
      <button type="button" className="tcard-main" onClick={() => setOpenCard((v) => !v)} aria-expanded={openCard}>
        <span className={`pos-side ${t.buy ? 'buy' : 'sell'}`}>{t.buy ? 'BUY' : 'SELL'}</span>
        <div className="tcard-id">
          <strong>
            {t.symbol}
            {who && <em className={`tcard-role ${t.role}`}>{who}</em>}
            {t.open && <em className="tcard-live">ochiq</em>}
          </strong>
          <small>{t.volume} lot · {px(t.entry)}{t.exit != null ? ` → ${px(t.exit)}` : ''}</small>
        </div>
        <div className="tcard-pnl">
          <strong className={t.profit >= 0 ? 'up' : 'down'}>{signed(t.profit)}</strong>
          {chats ? <span className="tcard-chats">💬 {chats}</span> : note ? <Icon name="note" size={14} /> : <small>{t.open ? 'joriy' : t.cause}</small>}
        </div>
      </button>

      {note && !openCard && <p className="tcard-note-preview">“{note.text}”</p>}

      {t.own && <p className="own-note">✋ {OWN_STOPS_WARNING}</p>}
      {openCard && Number(t.late) > 0 && <p className="own-note muted">⏳ Broker narxi farqi sababli {t.late} soniya kechikib ochilgan.</p>}

      {openCard && (
        <div className="tcard-body">
          <div className="tcard-grid">
            <div><small>Hisob</small><b>{t.account}</b></div>
            <div><small>Ticket</small><b>#{t.ticket}</b></div>
            <div><small>Ochilgan</small><b>{dt(t.openedAt)}</b></div>
            <div><small>{t.open ? 'Holat' : 'Yopilgan'}</small><b>{t.open ? 'Ochiq' : dt(t.closedAt)}</b></div>
            <div><small>Stop-loss</small><b>{t.sl ? px(t.sl) : '—'}</b></div>
            <div><small>Take-profit</small><b>{t.tp ? px(t.tp) : '—'}</b></div>
            {!t.open && <div><small>Yopilish sababi</small><b>{t.cause}</b></div>}
            {t.isCopy && <div><small>Turi</small><b>Nusxa bitim</b></div>}
          </div>

          {t.open && (t.isCopy || t.role === 'trader') ? (
            <TradeChat
              tradeKey={t.key}
              trader={t.role === 'trader'}
              privateNote={note && (
                <p className="chat-private">Eski shaxsiy izoh (faqat siz): {note.text} <button type="button" onClick={() => { onSave(t.key, ''); setDraft('') }}>O‘chirish</button></p>
              )}
              fallback={noteBox}
            />
          ) : noteBox}
        </div>
      )}
    </div>
  )
}
