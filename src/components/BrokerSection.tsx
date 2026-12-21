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

      <div className="cfx-grid" style={{ gridTemplateColumns: '1fr' }}>
        <label className="cfx-field"><span>Hisobga nom bering</span><input placeholder="Masalan, Asosiy hisob" value={form.brokerName} onChange={(e) => set('brokerName', e.target.value)} /></label>
        <label className="cfx-field"><span>Hisob logini</span><input inputMode="numeric" value={form.accountLogin} onChange={(e) => set('accountLogin', e.target.value)} /></label>
        <label className="cfx-field"><span>Server</span><input value={form.server} onChange={(e) => set('server', e.target.value)} /></label>
      </div>

      <button className="btn-primary block" type="button" onClick={save}><Icon name="check" size={16} /> Hisobni qo‘shish</button>

      {accounts.length > 0 && (
        <div style={{ marginTop: 14 }}>
          {accounts.map((a) => (
            <div key={a.id} className="cfx-acct">
              <div>
                <strong>{a.brokerName || 'Hisob'}</strong>
                <small>{a.brokerType.toUpperCase()} · {a.accountLogin} · {a.server}</small>
              </div>
              <button className="btn-small outline" type="button" onClick={() => remove(a.id)}>O‘chirish</button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
