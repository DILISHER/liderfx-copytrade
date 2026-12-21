import { useState } from 'react'
import { Icon } from './Icons'
import type { BrokerConnection } from '../types'

const read = (key: string): BrokerConnection[] => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : [] } catch { return [] }
}

export function BrokerSection({ title, storageKey, role }: { title: string; storageKey: string; role: 'trader' | 'copy_trader' }) {
  const [accounts, setAccounts] = useState<BrokerConnection[]>(() => read(storageKey))
  const [form, setForm] = useState<Omit<BrokerConnection, 'id' | 'connected' | 'verificationStatus' | 'lastSync'>>({
    brokerName: '', brokerType: 'mt5', accountLogin: '', server: '', accountType: 'demo', currency: 'USD',
    leverage: '1:100', readOnly: true, connectionMode: 'mt5-webrequest', notes: '', balance: undefined, equity: undefined,
  })

  const save = () => {
    const next: BrokerConnection = {
      ...form,
      id: `${Date.now()}`,
      connected: true,
      verificationStatus: 'pending',
      lastSync: new Date().toISOString(),
    }
    const updated = [next, ...accounts]
    setAccounts(updated)
    localStorage.setItem(storageKey, JSON.stringify(updated))
    // Sirlar, investor/master password SAQLANMAYDI. MT5 `WebRequest` + own relay + MT5_WEBHOOK_SECRET server env.
  }

  const remove = (id: string) => {
    const updated = accounts.filter((a) => a.id !== id)
    setAccounts(updated)
    localStorage.setItem(storageKey, JSON.stringify(updated))
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm({ ...form, [k]: v })

  return (
    <section className="panel cfx-connect">
      <h3 className="cfx-h">{title}</h3>
      <p className="cfx-sub">
        Rol: <strong>{role === 'trader' ? 'Treyder' : 'Oddiy copy-trader'}</strong>. Bu yerda faqat hisob ma’lumotlari
        saqlanadi. Parol va maxfiy kalitlar saqlanmaydi, real buyurtmalar yuborilmaydi (DRY_RUN).
      </p>

      <div className="cfx-label">Hisob turi</div>
      <div className="seg" role="radiogroup" aria-label="Hisob turi">
        {(['demo', 'live', 'prop'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={form.accountType === t}
            className={`${form.accountType === t ? 'active' : ''} ${t === 'live' ? 'live' : ''}`}
            onClick={() => set('accountType', t)}>
            {t === 'demo' ? 'Demo' : t === 'live' ? 'Real' : 'Prop'}
          </button>
        ))}
      </div>

      <div className="cfx-label" style={{ marginTop: 14 }}>Platforma</div>
      <div className="seg" role="radiogroup" aria-label="Platforma">
        {(['mt5', 'forex', 'prop'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={form.brokerType === t}
            className={form.brokerType === t ? 'active' : ''} onClick={() => set('brokerType', t)}>
            {t === 'mt5' ? 'MT5' : t === 'forex' ? 'Forex' : 'Prop'}
          </button>
        ))}
      </div>

      <div className="cfx-grid">
        <label className="cfx-field"><span>Broker nomi</span><input placeholder="Masalan, Exness" value={form.brokerName} onChange={(e) => set('brokerName', e.target.value)} /></label>
        <label className="cfx-field"><span>Hisob logini</span><input inputMode="numeric" value={form.accountLogin} onChange={(e) => set('accountLogin', e.target.value)} /></label>
        <label className="cfx-field"><span>Server</span><input value={form.server} onChange={(e) => set('server', e.target.value)} /></label>
        <label className="cfx-field"><span>Valyuta</span><input value={form.currency} onChange={(e) => set('currency', e.target.value)} /></label>
        <label className="cfx-field"><span>Leverage</span><input value={form.leverage} onChange={(e) => set('leverage', e.target.value)} /></label>
        <label className="cfx-field">
          <span>Ulanish usuli</span>
          <select value={form.connectionMode} onChange={(e) => set('connectionMode', e.target.value as BrokerConnection['connectionMode'])}>
            <option value="mt5-webrequest">MT5 WebRequest</option>
            <option value="own-bridge">O‘z ko‘prigi (bridge)</option>
            <option value="manual">Qo‘lda</option>
          </select>
        </label>
        <label className="cfx-field"><span>Balans</span><input type="number" value={form.balance ?? ''} onChange={(e) => set('balance', e.target.value ? Number(e.target.value) : undefined)} /></label>
        <label className="cfx-field"><span>Equity</span><input type="number" value={form.equity ?? ''} onChange={(e) => set('equity', e.target.value ? Number(e.target.value) : undefined)} /></label>
      </div>
      <label className="cfx-field"><span>Izoh</span><input value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></label>
      <label className="cfx-check">
        <input type="checkbox" checked={form.readOnly} onChange={(e) => set('readOnly', e.target.checked)} />
        <span>Faqat o‘qish (read-only)</span>
      </label>

      <button className="btn-primary block" type="button" onClick={save}><Icon name="check" size={16} /> Hisobni qo‘shish</button>

      {accounts.length > 0 && (
        <div style={{ marginTop: 14 }}>
          {accounts.map((a) => (
            <div key={a.id} className="cfx-acct">
              <div>
                <strong>{a.brokerName || 'Broker'}</strong>
                <small>{a.brokerType.toUpperCase()} · {a.accountLogin} · {a.server} · {a.accountType}</small>
                <small>{a.currency} · {a.leverage} · {a.verificationStatus}{a.readOnly ? ' · read-only' : ''}</small>
              </div>
              <button className="btn-small outline" type="button" onClick={() => remove(a.id)}>O‘chirish</button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
