import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { createAgentToken, deleteAgentToken, getAgentTokenInfo, getBackendSession, linkMt5Account, listMt5Accounts, loginWithTelegram } from '../backend'

// Broker (MT5 hisob) ulash ekrani. Ulangan hisoblar Portfelda ko'rinadi va shu yerda boshqarilmaydi.
export function Mt5AccountLink({ onDone }: { onDone?: () => void } = {}) {
  const [session, setSession] = useState(() => getBackendSession())
  const [agentConfigured, setAgentConfigured] = useState(false)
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
  const [confirmLive, setConfirmLive] = useState(false)
  const [hasToken, setHasToken] = useState(false)
  const [tokenCreatedAt, setTokenCreatedAt] = useState<string | null>(null)
  const [newToken, setNewToken] = useState('')
  const [tokenBusy, setTokenBusy] = useState(false)
  const [tokenError, setTokenError] = useState('')
  const [tokenCopied, setTokenCopied] = useState(false)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')

  const refresh = async () => {
    if (!getBackendSession()) return
    try {
      const data = await listMt5Accounts()
      setAgentConfigured(data.agentConfigured)
      try {
        const info = await getAgentTokenInfo()
        setHasToken(info.hasToken)
        setTokenCreatedAt(info.createdAt)
      } catch {}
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
    setDone('')
    if (!/^\d{4,12}$/.test(form.login.trim())) { setError('Login 4-12 xonali raqam bo‘lishi kerak'); return }
    if (form.server.trim().length < 2) { setError('Server nomini yozing (masalan Broker-Demo)'); return }
    if (form.password.length < 4) { setError('Parol kamida 4 belgi'); return }
    if (form.accountType !== 'demo' && !confirmLive) { setError('Real pul hisobi uchun tasdiqni belgilang'); return }
    setBusy(true)
    try {
      await linkMt5Account({ ...form, role: form.role, login: form.login.trim(), server: form.server.trim(), confirmLive: form.accountType !== 'demo' ? confirmLive : undefined })
      setForm({ ...form, password: '' })
      setDone('Hisob yuborildi va shifrlandi. Agent uni avtomatik oladi — boshqa hech narsa qilish shart emas.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisob ulanmadi')
    } finally {
      setBusy(false)
    }
  }

  const makeToken = async () => {
    setTokenBusy(true)
    setTokenError('')
    setTokenCopied(false)
    try {
      const token = await createAgentToken()
      setNewToken(token)
      setHasToken(true)
      setTokenCreatedAt(new Date().toISOString())
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Token yaratilmadi')
    } finally {
      setTokenBusy(false)
    }
  }

  const revokeToken = async () => {
    setTokenBusy(true)
    setTokenError('')
    try {
      await deleteAgentToken()
      setHasToken(false)
      setTokenCreatedAt(null)
      setNewToken('')
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Token bekor qilinmadi')
    } finally {
      setTokenBusy(false)
    }
  }

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(newToken)
      setTokenCopied(true)
    } catch {
      setTokenCopied(false)
    }
  }

  const isLive = form.accountType !== 'demo'
  const canSubmit = !busy && (!isLive || confirmLive)

  return (
    <div className="cfx-connect">
      <section className="panel">
        <h3 className="cfx-h">Broker ulash</h3>
        <p className="cfx-sub">
          MT5 hisobingizni ulang, terminal LiderFX agentida avtomatik ochiladi. Parol AES-256-GCM bilan shifrlanadi
          va telefonga qaytmaydi. Bu <strong>to‘liq savdo huquqi</strong>, shuning uchun faqat o‘z hisobingizni ulang.
        </p>
      </section>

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
          <section className="panel">
            <div className="cfx-label">Hisob roli</div>
            <div className="seg" role="radiogroup" aria-label="Hisob roli">
              <button type="button" role="radio" aria-checked={form.role === 'copier'} className={form.role === 'copier' ? 'active' : ''} onClick={() => setForm({ ...form, role: 'copier' })}>
                Follower
              </button>
              <button type="button" role="radio" aria-checked={form.role === 'trader'} className={form.role === 'trader' ? 'active' : ''} onClick={() => setForm({ ...form, role: 'trader' })}>
                Treyder
              </button>
            </div>
            <p className="cfx-hint">
              {form.role === 'copier' ? 'Follower: bitimlar shu hisobda nusxalanadi.' : 'Treyder: bu hisobning bitimlari signal manbasi bo‘ladi.'}
            </p>

            <div className="cfx-label" style={{ marginTop: 14 }}>Hisob turi</div>
            <div className="seg" role="radiogroup" aria-label="Hisob turi">
              {(['demo', 'live', 'prop'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={form.accountType === t}
                  className={`${form.accountType === t ? 'active' : ''} ${t === 'live' ? 'live' : ''}`}
                  onClick={() => { setForm({ ...form, accountType: t }); setConfirmLive(false) }}
                >
                  {t === 'demo' ? 'Demo' : t === 'live' ? 'Real' : 'Prop'}
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <label className="cfx-field">
              <span>MT5 login</span>
              <input inputMode="numeric" autoComplete="off" placeholder="51234567" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value.replace(/[^\d]/g, '') })} />
            </label>
            <label className="cfx-field">
              <span>Server</span>
              <input autoComplete="off" placeholder="Broker-Demo" value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} />
            </label>
            <label className="cfx-field">
              <span>MT5 parol</span>
              <input type="password" autoComplete="new-password" name="mt5-password" placeholder="••••••••" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </label>

            {isLive && (
              <div className="note warn">
                <span>⚠️</span>
                <span>
                  <strong>Real pul hisobi.</strong> Bu hisobda haqiqiy pul bilan savdo bo‘ladi. Riskni tushunib, faqat o‘z hisobingizni ulang.
                  <label className="cfx-check">
                    <input type="checkbox" checked={confirmLive} onChange={(e) => setConfirmLive(e.target.checked)} />
                    <span>Real pul bilan savdo riskini tushunaman</span>
                  </label>
                </span>
              </div>
            )}

            <button className="btn-primary block" type="button" disabled={!canSubmit} onClick={submit}>
              <Icon name={busy ? 'layers' : 'plus'} size={16} /> {busy ? 'Yuborilmoqda…' : 'Hisobni ulash'}
            </button>

            {error && <p className="mt5-error">{error}</p>}
            {done && (
              <>
                <p className="mt5-ok">{done}</p>
                {onDone && <button className="btn-outline block" type="button" style={{ marginTop: 10 }} onClick={onDone}>Portfelga o‘tish</button>}
              </>
            )}
          </section>

          <details className="panel cfx-details">
            <summary>Kompyuter agenti (token), ixtiyoriy</summary>
            <p className="cfx-sub">
              Token faqat hisobni o‘z kompyuteringizdagi terminal bilan ishlatmoqchi bo‘lsangiz kerak. Oddiy foydalanishda
              token ham, kompyuter ham shart emas.
            </p>
            <p className="cfx-hint">
              {hasToken
                ? `✓ Token faol${tokenCreatedAt ? ` (yaratilgan: ${tokenCreatedAt.slice(0, 10)})` : ''}`
                : 'Token yo‘q. Bu shart emas, hisobingiz baribir agentga ulanadi.'}
            </p>
            {newToken && (
              <div className="agent-token-box">
                <code>{newToken}</code>
                <button className="btn-outline block" type="button" onClick={() => void copyToken()}>
                  {tokenCopied ? '✓ Nusxalandi' : 'Tokenni nusxalash'}
                </button>
                <small>Bu token faqat hozir ko‘rsatiladi. Saqlab oling: keyingi yaratish eskisini bekor qiladi.</small>
              </div>
            )}
            {tokenError && <p className="mt5-error">{tokenError}</p>}
            <div className="agent-token-actions">
              <button className="btn-outline" type="button" disabled={tokenBusy} onClick={() => void makeToken()}>
                {tokenBusy ? '…' : hasToken ? 'Tokenni yangilash' : 'Token yaratish'}
              </button>
              {hasToken && (
                <button className="btn-outline" type="button" disabled={tokenBusy} onClick={() => void revokeToken()}>
                  Tokenni bekor qilish
                </button>
              )}
            </div>
          </details>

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
