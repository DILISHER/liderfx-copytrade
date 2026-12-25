import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { backendGetState, backendPutState, forgetMt5Password, getBackendSession, linkMt5Account, listMt5Accounts, loginWithTelegram } from '../backend'
import { loadSaved, markSaved, mergeSaved, savedId, savedPending, savedRevision, sentSaved, storeSaved, type SavedAccount } from '../utils/savedAccounts'

// Broker (MT5 hisob) ulash ekrani. Ulangan hisoblar Portfelda boshqariladi; bu yerda eslab qolingan
// ro'yxat turadi (nom berish, qayta ulash). Parol serverda shifrlangan saqlanadi, telefonga qaytmaydi.
export function Mt5AccountLink({ onDone }: { onDone?: () => void } = {}) {
  const [session, setSession] = useState(() => getBackendSession())
  const [agentConfigured, setAgentConfigured] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<SavedAccount[]>(loadSaved)
  const [connected, setConnected] = useState<string[]>([])
  const [withPassword, setWithPassword] = useState<string[]>([])
  const [roles, setRoles] = useState<Record<string, 'trader' | 'copier'>>({})
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [form, setForm] = useState({
    login: '',
    server: '',
    password: '',
    role: 'copier' as 'trader' | 'copier',
    accountType: 'demo' as 'demo' | 'live' | 'prop',
  })
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')

  // Ro'yxat telefonda va serverda saqlanadi (boshqa qurilmada ham ko'rinadi).
  const persist = (list: SavedAccount[], remote = true) => {
    setSaved(list)
    storeSaved(list)
    const token = getBackendSession()
    if (remote && token) {
      const sent = markSaved()
      void backendPutState(token, 'ct_saved_accounts_v1', list).then(() => sentSaved(sent)).catch(() => {})
    }
  }

  const refresh = async () => {
    const token = getBackendSession()
    if (!token) return
    const before = savedRevision()
    try {
      const [data, remote] = await Promise.all([
        listMt5Accounts(),
        backendGetState(token, 'ct_saved_accounts_v1').catch(() => undefined),
      ])
      setAgentConfigured(data.agentConfigured)
      setConnected(data.accounts.map(savedId))
      setRoles(Object.fromEntries(data.accounts.map((item) => [savedId(item), item.role])))
      setWithPassword(data.savedPasswords.map(savedId))
      // Serverdagi ro'yxat o'qilmagan bo'lsa, uni ustidan yozib yubormaymiz.
      // Javob kelguncha nom yozilgan bo'lsa, eski ro'yxat uni bosib ketmasin.
      const local = savedPending() || before !== savedRevision()
      persist(mergeSaved(loadSaved(), local ? undefined : remote, data.accounts), remote !== undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ma‘lumot olinmadi')
    }
  }

  useEffect(() => {
    if (session) { void refresh(); return }
    const timer = setInterval(() => {
      const found = getBackendSession()
      if (found) { setSession(found); clearInterval(timer) }
    }, 1000)
    return () => clearInterval(timer)
  }, [session])

  const retryLogin = async () => {
    setLoginBusy(true)
    setLoginError('')
    try {
      const initData = (window.Telegram?.WebApp as { initData?: string } | undefined)?.initData || ''
      if (!initData) {
        setLoginError('Ilova Telegram ichidan ochilmagan — @LiderFX_bot menyusidan oching.')
        return
      }
      await loginWithTelegram(initData)
      setSession(getBackendSession())
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Serverga ulanib bo‘lmadi. Biroz kutib qayta urining.')
    } finally {
      setLoginBusy(false)
    }
  }

  const submit = async () => {
    setError('')
    if (!/^\d{4,12}$/.test(form.login.trim())) { setError('Login 4-12 xonali raqam bo‘lishi kerak'); return }
    if (form.server.trim().length < 2) { setError('Server nomini yozing (masalan Broker-Demo)'); return }
    if (!(hasPassword && !form.password) && form.password.length < 4) { setError('Parol kamida 4 belgi'); return }
    setBusy(true)
    try {
      const login = form.login.trim()
      const server = form.server.trim()
      await linkMt5Account({ ...form, role, login, server })
      const entry = { login, server, name: '' }
      const list = loadSaved()
      persist(list.some((item) => savedId(item) === savedId(entry)) ? list : [entry, ...list])
      setForm({ ...form, password: '' })
      onDone?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisob ulanmadi')
    } finally {
      setBusy(false)
    }
  }

  const canSubmit = !busy
  const hasPassword = withPassword.includes(savedId({ login: form.login.trim(), server: form.server.trim() }))

  // Ulangan hisobning roli qulflangan: Treyder ↔ Nusxalovchi almashtirilmaydi.
  const lockedRole = roles[savedId({ login: form.login.trim(), server: form.server.trim() })]
  const role = lockedRole ?? form.role

  const forget = async (item: SavedAccount) => {
    setError('')
    try {
      await forgetMt5Password(item.login, item.server)
    } catch {
      setError('Saqlangan parol o‘chirilmadi, qayta urinib ko‘ring')
      return
    }
    persist(saved.filter((x) => savedId(x) !== savedId(item)))
    setWithPassword((list) => list.filter((id) => id !== savedId(item)))
  }

  const named = (id: string, name: string) => loadSaved().map((item) => (savedId(item) === id ? { ...item, name: name.trim() } : item))
  // Yozilayotgan nom darhol telefonda saqlanadi; serverga maydondan chiqqanda yoki ✓ bosilganda ketadi.
  const typeName = (id: string, name: string) => {
    setEditing({ id, name })
    storeSaved(named(id, name))
    markSaved()
  }
  const saveName = () => {
    if (!editing) return
    persist(named(editing.id, editing.name))
    setEditing(null)
  }

  return (
    <div className="cfx-connect">
      {!session ? (
        <section className="panel">
          <p className="cfx-sub" style={{ marginTop: 0 }}>
            Serverga kirish hali ochilmagan (server uxlab qolgan bo‘lishi mumkin).
          </p>
          <button className="btn-primary block" type="button" disabled={loginBusy} onClick={() => void retryLogin()}>
            {loginBusy ? 'Ulanmoqda…' : 'Serverga qayta ulanish'}
          </button>
          {loginError && <p className="mt5-error">{loginError}</p>}
        </section>
      ) : (
        <>
          {saved.length > 0 && (
            <section className="panel">
              <div className="cfx-label">Saqlangan hisoblar</div>
              {saved.map((item) => {
                const id = savedId(item)
                const title = item.name || `Hisob ${item.login}`
                return (
                  <div className="saved-acct" key={id}>
                    {editing?.id === id ? (
                      <>
                        <input autoFocus maxLength={30} aria-label="Hisob nomi" placeholder="Hisobga nom bering" value={editing.name} onChange={(e) => typeName(id, e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === 'Enter') saveName() }} />
                        <button type="button" className="saved-btn ok" aria-label="Nomni saqlash" onClick={saveName}><Icon name="check" size={16} /></button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="saved-main" onClick={() => setForm({ ...form, login: item.login, server: item.server, password: '' })}>
                          <strong>{title}</strong>
                          <small>{item.server}</small>
                        </button>
                        <button type="button" className="saved-btn text" onClick={() => setEditing({ id, name: item.name })}>{item.name ? 'Nomni o‘zgartirish' : 'Nom berish'}</button>
                        {!connected.includes(id) && (
                          <button type="button" className="saved-btn" aria-label={`${title} — ro‘yxatdan olib tashlash`} onClick={() => void forget(item)}>×</button>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </section>
          )}

          <section className="panel">
            <div className="cfx-label">Hisob roli</div>
            <div className="seg" role="radiogroup" aria-label="Hisob roli">
              <button type="button" role="radio" aria-checked={role === 'trader'} className={role === 'trader' ? 'active' : ''} disabled={Boolean(lockedRole)} onClick={() => setForm({ ...form, role: 'trader' })}>
                Treyder
              </button>
              <button type="button" role="radio" aria-checked={role === 'copier'} className={role === 'copier' ? 'active' : ''} disabled={Boolean(lockedRole)} onClick={() => setForm({ ...form, role: 'copier' })}>
                Nusxalovchi
              </button>
            </div>
            <p className="cfx-hint">
              {lockedRole ? 'Bu hisob ulangan, roli o‘zgarmaydi.' : role === 'copier' ? 'Nusxalovchi: bitimlar shu hisobda nusxalanadi.' : 'Treyder: bu hisobning bitimlari signal manbasi bo‘ladi.'}
            </p>
          </section>

          <section className="panel">
            <label className="cfx-field">
              <span>Server</span>
              <input autoComplete="off" placeholder="Broker-Demo" value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} />
            </label>
            <label className="cfx-field">
              <span>MT5 login</span>
              <input inputMode="numeric" autoComplete="off" placeholder="51234567" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value.replace(/[^\d]/g, '') })} />
            </label>
            <label className="cfx-field">
              <span>MT5 parol</span>
              <input type="password" autoComplete="new-password" name="mt5-password" placeholder={hasPassword ? 'Saqlangan parol ishlatiladi' : '••••••••'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </label>
            {hasPassword && <p className="cfx-hint" style={{ margin: '-4px 0 12px' }}>Parol saqlangan. Yangisini yozsangiz, almashadi.</p>}

            <button className="btn-primary block" type="button" disabled={!canSubmit} onClick={submit}>
              <Icon name={busy ? 'layers' : 'plus'} size={16} /> {busy ? 'Yuborilmoqda…' : 'Hisobni ulash'}
            </button>

            {error && <p className="mt5-error">{error}</p>}
          </section>

          {!agentConfigured && (
            <p className="cfx-hint" style={{ textAlign: 'center' }}>
              VPS agent hali sozlanmagan: hisob saqlanadi, lekin terminal ochilmaydi. Agent tayyor bo‘lganda ulanadi.
            </p>
          )}
        </>
      )}
    </div>
  )
}
