import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { getBackendSession, linkMt5Account, listMt5Accounts, unlinkMt5Account, type Mt5Account } from '../backend'

const STATUS_LABEL: Record<Mt5Account['status'], string> = {
  pending: 'VPS kutilmoqda',
  deployed: 'Ishlayapti',
  error: 'Xato',
  stopped: 'To‘xtagan',
}

const STATUS_CLASS: Record<Mt5Account['status'], string> = {
  pending: 'pending',
  deployed: 'deployed',
  error: 'error',
  stopped: 'error',
}

export function Mt5AccountLink() {
  const [session, setSession] = useState(() => getBackendSession())
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  const [agentConfigured, setAgentConfigured] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [form, setForm] = useState({
    login: '',
    server: '',
    password: '',
    role: 'copier' as 'trader' | 'copier',
    accountType: 'demo' as 'demo' | 'live' | 'prop',
  })

  const refresh = async () => {
    if (!getBackendSession()) { setLoading(false); return }
    try {
      const data = await listMt5Accounts()
      setAccounts(data.accounts)
      setAgentConfigured(data.agentConfigured)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisoblar olinmadi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session) { setLoading(true); void refresh(); return }
    const timer = setInterval(() => {
      const found = getBackendSession()
      if (found) { setSession(found); clearInterval(timer) }
    }, 1000)
    return () => clearInterval(timer)
  }, [session])

  const submit = async () => {
    setError('')
    setDone('')
    if (!/^\d{4,12}$/.test(form.login.trim())) { setError('Login 4-12 xonali raqam bo‘lishi kerak'); return }
    if (form.server.trim().length < 2) { setError('Server nomini yozing (masalan Broker-Demo)'); return }
    if (form.password.length < 4) { setError('Parol kamida 4 belgi'); return }
    setBusy(true)
    try {
      await linkMt5Account({ ...form, login: form.login.trim(), server: form.server.trim() })
      setForm({ ...form, password: '' })
      setDone('Hisob yuborildi. Parol shifrlandi va boshqa ko‘rsatilmaydi.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisob ulanmadi')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    setBusy(true)
    try {
      await unlinkMt5Account(id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirilmadi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="settings-card">
      <h3>MT5 hisobni ulash</h3>
      <p className="settings-note">
        VPS 24/7 terminalni boshqaradi, siz telefonda qolasiz. Parol AES-256-GCM bilan shifrlanadi,
        telefonga qaytmaydi va loglarga yozilmaydi. Bu <strong>to‘liq savdo huquqi</strong> — faqat o‘z hisobingizni ulang.
      </p>

      {!session ? (
        <div className="mt5-note">Telegram Mini App ichida oching — hisobni ulash uchun serverga kirish kerak.</div>
      ) : (
        <>
          <div className="settings-grid">
            <label>Rol
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'trader' | 'copier' })}>
                <option value="copier">Copy-trader (follower)</option>
                <option value="trader">Treyder (signallar manbasi)</option>
              </select>
            </label>
            <label>Account turi
              <select value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value as 'demo' | 'live' | 'prop' })}>
                <option value="demo">Demo</option>
                <option value="live">Live</option>
                <option value="prop">Prop</option>
              </select>
            </label>
            <label>MT5 login
              <input inputMode="numeric" autoComplete="off" placeholder="51234567" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value.replace(/[^\d]/g, '') })} />
            </label>
            <label>Server
              <input autoComplete="off" placeholder="Broker-Demo" value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} />
            </label>
            <label>MT5 parol
              <input type="password" autoComplete="new-password" name="mt5-password" placeholder="••••••••" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </label>
          </div>

          <button className="btn-outline" type="button" disabled={busy} onClick={submit}>
            <Icon name={busy ? 'layers' : 'plus'} size={15} /> {busy ? 'Yuborilmoqda...' : 'Hisobni ulash'}
          </button>

          {error && <p className="mt5-error">{error}</p>}
          {done && <p className="mt5-ok">{done}</p>}

          {loading ? (
            <p className="settings-note">Yuklanmoqda...</p>
          ) : accounts.length === 0 ? (
            <p className="settings-note">Hali hisob ulanmagan.</p>
          ) : (
            <div>
              {accounts.map((account) => (
                <div className="mt5-account" key={account.id}>
                  <div>
                    <div className="mt5-account-title">
                      {account.role === 'trader' ? 'Treyder' : 'Follower'} · {account.accountType.toUpperCase()}
                      <span className={`mt5-status ${STATUS_CLASS[account.status]}`}>{STATUS_LABEL[account.status]}</span>
                    </div>
                    <small>{account.loginMasked} · {account.server}</small>
                    {account.statusMessage && <small>{account.statusMessage}</small>}
                  </div>
                  <button className="btn-outline" type="button" disabled={busy} onClick={() => remove(account.id)}>
                    <Icon name="close" size={13} /> O‘chirish
                  </button>
                </div>
              ))}
            </div>
          )}

          {!agentConfigured && (
            <p className="settings-note">
              VPS agent hali sozlanmagan: hisob saqlanadi, lekin terminal ochilmaydi. VPS tayyor bo‘lganda agent ulanadi.
            </p>
          )}
        </>
      )}
    </section>
  )
}
