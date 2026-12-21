import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { CopySettings } from './CopySettings'
import { createAgentToken, deleteAgentToken, getAgentTokenInfo, getBackendSession, linkMt5Account, listMt5Accounts, loginWithTelegram, setMt5AccountRole, unlinkMt5Account, type Mt5Account } from '../backend'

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

export function Mt5AccountLink({ formOnly = false }: { formOnly?: boolean } = {}) {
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
    role: '' as '' | 'trader' | 'copier',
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
    if (!getBackendSession()) { setLoading(false); return }
    try {
      const data = await listMt5Accounts()
      setAccounts(data.accounts)
      setAgentConfigured(data.agentConfigured)
      try {
        const info = await getAgentTokenInfo()
        setHasToken(info.hasToken)
        setTokenCreatedAt(info.createdAt)
      } catch {}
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
    if (!form.role) { setError('Rolni tanlang: Treyder yoki Follower'); return }
    if (!/^\d{4,12}$/.test(form.login.trim())) { setError('Login 4-12 xonali raqam bo‘lishi kerak'); return }
    if (form.server.trim().length < 2) { setError('Server nomini yozing (masalan Broker-Demo)'); return }
    if (form.password.length < 4) { setError('Parol kamida 4 belgi'); return }
    if (form.accountType !== 'demo' && !confirmLive) { setError('Real pul hisobi uchun tasdiqni belgilang'); return }
    setBusy(true)
    try {
      await linkMt5Account({ ...form, role: form.role, login: form.login.trim(), server: form.server.trim(), confirmLive: form.accountType !== 'demo' ? confirmLive : undefined })
      setForm({ ...form, password: '' })
      setDone('Hisob yuborildi va shifrlandi. Agent uni avtomatik oladi — telefonda boshqa hech narsa qilish shart emas.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hisob ulanmadi')
    } finally {
      setBusy(false)
    }
  }

  const changeRole = async (account: Mt5Account) => {
    const next = account.role === 'trader' ? 'copier' : 'trader'
    setBusy(true)
    setError('')
    setDone('')
    try {
      await setMt5AccountRole(account.id, next)
      setDone(next === 'trader' ? 'Bu hisob endi Treyder (signallar manbasi).' : 'Bu hisob endi Follower.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rol o‘zgartirilmadi')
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
        📱 Hammasi telefonda: hisobni ulang — terminal LiderFX agentida avtomatik ochiladi,
        kompyuterga hech narsa o‘rnatishingiz shart emas. Parol AES-256-GCM bilan shifrlanadi,
        telefonga qaytmaydi va loglarga yozilmaydi. Bu <strong>to‘liq savdo huquqi</strong> — faqat o‘z hisobingizni ulang.
      </p>

      {!session ? (
        <div className="mt5-note">
          Serverga kirish hali ochilmagan (server First marta uxlab qolgan bo‘lishi mumkin).
          <button className="btn-outline" type="button" disabled={loginBusy} onClick={() => void retryLogin()}>
            {loginBusy ? 'Ulanmoqda…' : 'Serverga qayta ulanish'}
          </button>
          {loginError && <p className="mt5-error">{loginError}</p>}
        </div>
      ) : (
        <>
          <div className="settings-grid">
            <label>Rol
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as '' | 'trader' | 'copier' })}>
                <option value="">Rolni tanlang</option>
                <option value="trader">Treyder (signallar manbasi)</option>
                <option value="copier">Copy-trader (follower)</option>
              </select>
            </label>
            <label>Account turi
              <select value={form.accountType} onChange={(e) => { setForm({ ...form, accountType: e.target.value as 'demo' | 'live' | 'prop' }); setConfirmLive(false) }}>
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

          {form.accountType !== 'demo' && (
            <div className="live-warning">
              <strong>⚠️ Real pul hisobi!</strong>
              <p>Bu hisobda haqiqiy pul bilan savdo bo‘ladi. Faqat o‘z hisobingizni ulang va riskni tushuning.</p>
              <label className="live-confirm">
                <input type="checkbox" checked={confirmLive} onChange={(e) => setConfirmLive(e.target.checked)} />
                <span>Real pul bilan savdo riskini tushunaman</span>
              </label>
            </div>
          )}

          <button className="btn-primary" type="button" disabled={busy || (form.accountType !== 'demo' && !confirmLive)} onClick={submit}>
            <Icon name={busy ? 'layers' : 'plus'} size={15} /> {busy ? 'Yuborilmoqda...' : 'Hisobni ulash'}
          </button>

          {error && <p className="mt5-error">{error}</p>}
          {done && <p className="mt5-ok">{done}</p>}

          {!formOnly && (loading ? (
            <p className="settings-note">Yuklanmoqda...</p>
          ) : accounts.length === 0 ? (
            <p className="settings-note">Hali hisob ulanmagan.</p>
          ) : (
            <div>
              {accounts.map((account) => (
                <div className="mt5-account-block" key={account.id}>
                  <div className="mt5-account">
                    <div>
                      <div className="mt5-account-title">
                        {account.role === 'trader' ? 'Treyder' : 'Follower'} · {account.accountType !== 'demo' ? <span className="account-live">{account.accountType.toUpperCase()}</span> : account.accountType.toUpperCase()}
                        <span className={`mt5-status ${STATUS_CLASS[account.status]}`}>{STATUS_LABEL[account.status]}</span>
                      </div>
                      <small>{account.loginMasked} · {account.server}</small>
                      {account.balance != null && (
                        <small>Balans: {Number(account.balance).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} {account.currency || ''}</small>
                      )}
                      {account.statusMessage && <small>{account.statusMessage}</small>}
                    </div>
                    <div className="mt5-account-actions">
                      <button className="btn-outline" type="button" disabled={busy} onClick={() => changeRole(account)}>
                        <Icon name="copy" size={13} /> {account.role === 'trader' ? 'Follower qilish' : 'Treyder qilish'}
                      </button>
                      <button className="btn-outline danger" type="button" disabled={busy} onClick={() => remove(account.id)}>
                        <Icon name="close" size={13} /> O‘chirish
                      </button>
                    </div>
                  </div>
                  {account.role === 'copier' && (
                    <CopySettings
                      key={account.id}
                      account={account}
                      traderBalance={accounts.find((item) => item.role === 'trader')?.balance ?? null}
                      traderCurrency={accounts.find((item) => item.role === 'trader')?.currency ?? null}
                      traderAccounts={accounts.filter((item) => item.role === 'trader')}
                      onSaved={refresh}
                    />
                  )}
                </div>
              ))}
              {!accounts.some((account) => account.role === 'trader') && (
                <p className="mt5-error">Ko‘chirish ishlashi uchun bitta hisobni “Treyder qilish” tugmasi bilan belgilang.</p>
              )}
              {!accounts.some((account) => account.role === 'copier') && (
                <p className="mt5-note">Hozircha faqat treyder bor. Nusxa ochish uchun Follower hisobini ham ulang.</p>
              )}
            </div>
          ))}

          <div className="agent-token-panel">
            <strong>💻 Kompyuter agenti (token) — ixtiyoriy</strong>
            <p className="settings-note">
              Bu bo‘lim <strong>ixtiyoriy</strong>: hisobni o‘z kompyuteringizdagi terminal bilan
              ishlatmoqchi bo‘lsangiz shu token kerak. Oddiy foydalanishda token ham, kompyuter ham
              shart emas — hisobingiz LiderFX agentiga avtomatik ulanadi, siz faqat telefondan
              kuzatasiz va bitimlarni boshqarasiz.
            </p>
            <p className="settings-note">
              {hasToken
                ? `✓ Token faol${tokenCreatedAt ? ` (yaratilgan: ${tokenCreatedAt.slice(0, 10)})` : ''}`
                : 'Token yo‘q — bu shart emas, hisobingiz baribir agentga ulanadi.'}
            </p>
            {newToken && (
              <div className="agent-token-box">
                <code>{newToken}</code>
                <button className="btn-outline" type="button" onClick={() => void copyToken()}>
                  {tokenCopied ? '✓ Nusxalandi' : 'Tokenni nusxalash'}
                </button>
                <small>Bu token faqat hozir ko‘rsatiladi. Saqlab oling — keyingi yaratish eskisini bekor qiladi.</small>
              </div>
            )}
            {tokenError && <p className="mt5-error">{tokenError}</p>}
            <div className="agent-token-actions">
              <button className="btn-outline" type="button" disabled={tokenBusy} onClick={() => void makeToken()}>
                {tokenBusy ? '...' : hasToken ? 'Tokenni yangilash' : 'Token yaratish'}
              </button>
              {hasToken && (
                <button className="btn-outline" type="button" disabled={tokenBusy} onClick={() => void revokeToken()}>
                  Tokenni bekor qilish
                </button>
              )}
            </div>
          </div>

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
