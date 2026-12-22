import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CHAT_MAX, chatRequest, type ChatMessage } from '../utils/tradeChat'

const time = (ms: number) => new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Chat ochilmasa (bitim bog'lanmagan yoki server eski) fallback — shaxsiy izoh ko'rsatiladi.
export function TradeChat({ tradeKey, trader, privateNote, fallback }: { tradeKey: string; trader: boolean; privateNote?: ReactNode; fallback: ReactNode }) {
  const [accountId, ticket] = tradeKey.split(':')
  const path = `/${encodeURIComponent(accountId)}/${ticket}`
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const d = await chatRequest(path)
    setMessages(d.messages ?? [])
  }, [path])

  useEffect(() => {
    load().catch(() => setFailed(true))
    // Bitim yopilsa server 404 qaytaradi: chatni yopib, shaxsiy izohga o'tamiz.
    const id = window.setInterval(() => {
      if (!document.hidden) load().catch((e) => { if (e instanceof Error && e.message.includes('chat yo‘q')) { setMessages(null); setFailed(true) } })
    }, 5000)
    return () => window.clearInterval(id)
  }, [load])

  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight }, [messages?.length])

  const act = async (request: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await request()
      await load()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yuborilmadi')
      return false
    } finally {
      setBusy(false)
    }
  }

  const send = async () => {
    const text = draft.trim()
    if (text && await act(() => chatRequest(path, { method: 'POST', body: JSON.stringify({ text }) }))) setDraft('')
  }

  if (failed && !messages) return <>{fallback}</>
  if (!messages) return <p className="chat-empty">Yuklanmoqda…</p>

  return (
    <div className="chat">
      <span className="cfx-label">{trader ? 'Followerlar bilan chat · javobingizni hammasi ko‘radi' : 'Treyder bilan chat · boshqa followerlar ko‘rmaydi'}</span>
      {privateNote}
      <div className="chat-list" ref={list}>
        {messages.length === 0 && <p className="chat-empty">Hali xabar yo‘q. Birinchi bo‘lib yozing.</p>}
        {messages.map((m) => (
          <div className={`chat-msg ${m.mine ? 'mine' : ''}`} key={m.id}>
            <small><b>{m.mine ? 'Siz' : m.name}</b>{m.role === 'trader' && <em>Treyder</em>} {time(m.createdAt)}</small>
            <p>{m.text}</p>
            {m.canDelete && <button type="button" disabled={busy} onClick={() => act(() => chatRequest(`${path}/${m.id}`, { method: 'DELETE' }))}>O‘chirish</button>}
          </div>
        ))}
      </div>
      {error && <p className="mt5-error">{error}</p>}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); void send() }}>
        <input value={draft} maxLength={CHAT_MAX} placeholder="Xabar yozing…" aria-label="Xabar" onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="btn-small" disabled={busy || !draft.trim()}>Yuborish</button>
      </form>
    </div>
  )
}
