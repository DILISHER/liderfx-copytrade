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

  return (
    <section className="settings-card">
      <h3>{title}</h3>
      <p className="settings-note">Rol: <strong>{role === 'trader' ? 'Treyder' : 'Oddiy copy-trader'}</strong>. Real order <strong>DRY_RUN</strong>; secret/password saqlanmaydi. Own MT5 relay + `MT5_WEBHOOK_SECRET`, no `MetaAPI`.</p>

      <div className="settings-grid">
        <label>Broker<input placeholder="MT5 broker / Forex / prop" value={form.brokerName} onChange={(e) => setForm({ ...form, brokerName: e.target.value })} /></label>
        <label>Turi<select value={form.brokerType} onChange={(e) => setForm({ ...form, brokerType: e.target.value as BrokerConnection['brokerType'] })}><option value="mt5">MT5</option><option value="forex">Forex</option><option value="crypto">Crypto</option><option value="prop">Prop</option></select></label>
        <label>Account login<input value={form.accountLogin} onChange={(e) => setForm({ ...form, accountLogin: e.target.value })} /></label>
        <label>Server<input value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} /></label>
        <label>Account type<select value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value as BrokerConnection['accountType'] })}><option value="demo">Demo</option><option value="live">Live</option><option value="prop">Prop</option></select></label>
        <label>Currency<input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} /></label>
        <label>Leverage<input value={form.leverage} onChange={(e) => setForm({ ...form, leverage: e.target.value })} /></label>
        <label>Mode<select value={form.connectionMode} onChange={(e) => setForm({ ...form, connectionMode: e.target.value as BrokerConnection['connectionMode'] })}><option value="mt5-webrequest">MT5 WebRequest</option><option value="own-bridge">Own bridge</option><option value="manual">Manual</option></select></label>
        <label>Balance<input type="number" value={form.balance ?? ''} onChange={(e) => setForm({ ...form, balance: e.target.value ? Number(e.target.value) : undefined })} /></label>
        <label>Equity<input type="number" value={form.equity ?? ''} onChange={(e) => setForm({ ...form, equity: e.target.value ? Number(e.target.value) : undefined })} /></label>
        <label>Read-only<input type="checkbox" checked={form.readOnly} onChange={(e) => setForm({ ...form, readOnly: e.target.checked })} /></label>
        <label>Notes<input value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
      </div>
      <button className="btn-outline" type="button" onClick={save}><Icon name="check" size={15} /> Add broker account</button>

      {accounts.length > 0 && <div className="external-grid">
        {accounts.map((a) => <div key={a.id} className="settings-row">
          <span><strong>{a.brokerName}</strong><small>{a.brokerType} · {a.accountLogin} · {a.server} · {a.accountType}</small><small>{a.currency} · {a.leverage} · {a.verificationStatus} · readOnly={String(a.readOnly)}</small></span>
          <button className="btn-outline" type="button" onClick={() => remove(a.id)}>Remove</button>
        </div>)}
      </div>}
    </section>
  )
}
