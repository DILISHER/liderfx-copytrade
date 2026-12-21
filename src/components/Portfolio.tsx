import { Fragment, useEffect, useMemo, useState } from 'react'
import { CopySettings } from './CopySettings'
import { InfoTip } from './InfoTip'
import { LiveChart } from './LiveChart'
import { getBackendSession, getMt5Command, listMt5Accounts, normalizeBalance, sendMt5Command, setMt5AccountRole, unlinkMt5Account, waitForBackendSession, type Mt5Account } from '../backend'
import { money } from '../utils/format'

// Portfel = ulangan MT5 hisoblar: umumiy balans/equity (broker balansi) va har bir hisob boshqaruvi.
// Pul ilovada emas, brokerda turadi: depozit va yechish faqat broker kabinetida.

const STATUS_LABEL: Record<Mt5Account['status'], string> = {
  pending: 'Kutilmoqda',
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

const usd = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`

function accountBalance(account: Mt5Account) {
  if (account.balance == null || !Number.isFinite(Number(account.balance))) return '—'
  return `${money(Number(account.balance), 2)} ${account.currency || ''}`.trim()
}

export function Portfolio() {
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [confirmCmd, setConfirmCmd] = useState<{ accountId: string; type: 'close_all' | 'breakeven' } | null>(null)
  const [cmdFeedback, setCmdFeedback] = useState<Record<string, string>>({})
  const [cmdBusy, setCmdBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [accountBusy, setAccountBusy] = useState(false)

  const removeAccount = async (id: string) => {
    setAccountBusy(true)
    try {
      await unlinkMt5Account(id)
      setConfirmDelete(null)
      setReloadKey((value) => value + 1)
    } catch {
      setConfirmDelete(null)
    } finally {
      setAccountBusy(false)
    }
  }

  const toggleRole = async (account: Mt5Account) => {
    setAccountBusy(true)
    try {
      await setMt5AccountRole(account.id, account.role === 'trader' ? 'copier' : 'trader')
      setReloadKey((value) => value + 1)
    } catch {
      // Holat keyingi yangilanishda ko'rinadi.
    } finally {
      setAccountBusy(false)
    }
  }

  // SAVE / XAVFSIZ: buyruq serverga ketadi, agent bajaradi (1-2 soniya), holat shu yerda yangilanadi.
  const runCommand = async (account: Mt5Account, type: 'close_all' | 'breakeven') => {
    setConfirmCmd(null)
    setCmdBusy(true)
    setCmdFeedback((prev) => ({ ...prev, [account.id]: 'Buyruq yuborilmoqda…' }))
    try {
      const id = await sendMt5Command(account.id, type)
      let message = 'Agent kutilmoqda… kompyuter yoqilganini tekshiring'
      for (let i = 0; i < 14; i++) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        const cmd = await getMt5Command(id).catch(() => null)
        if (cmd?.status === 'done') { message = cmd.resultMessage || 'Bajarildi'; break }
        if (cmd?.status === 'failed') { message = cmd.resultMessage || 'Buyruq bajarilmadi'; break }
      }
      setCmdFeedback((prev) => ({ ...prev, [account.id]: message }))
    } catch (error) {
      setCmdFeedback((prev) => ({
        ...prev,
        [account.id]: error instanceof Error ? error.message : 'Buyruq yuborilmadi',
      }))
    } finally {
      setCmdBusy(false)
      setReloadKey((value) => value + 1)
    }
  }

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setInterval> | undefined
    const load = async () => {
      if (!getBackendSession()) return
      try {
        const data = await listMt5Accounts()
        if (!cancelled) setAccounts(data.accounts)
      } catch {
        // Backend vaqtincha javob bermasa, oxirgi ma'lumot qoladi.
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void (async () => {
      if (!getBackendSession()) await waitForBackendSession(20000)
      if (cancelled) return
      await load()
      if (!cancelled) setLoading(false)
      timer = setInterval(() => { void load() }, 5000)
    })()
    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
    }
  }, [reloadKey])

  const traderAccount = accounts.find((account) => account.role === 'trader')
  const copierAccounts = accounts.filter((account) => account.role === 'copier')
  const bothLive = traderAccount?.status === 'deployed' &&
    copierAccounts.some((account) => account.status === 'deployed')

  // Umumiy ko'rsatkichlar: follower (pul qo'yilgan) hisoblar, hammasi USD ga keltiriladi.
  const totals = useMemo(() => {
    let balance = 0, equity = 0, profit = 0, free = 0, has = false
    for (const a of copierAccounts) {
      const b = normalizeBalance(a.balance, a.currency)
      if (Number.isFinite(b)) { balance += b; has = true }
      const e = normalizeBalance(a.equity ?? a.balance, a.currency)
      if (Number.isFinite(e)) equity += e
      const p = normalizeBalance(a.profit ?? 0, a.currency)
      if (Number.isFinite(p)) profit += p
      const f = normalizeBalance(a.freeMargin ?? a.equity ?? a.balance, a.currency)
      if (Number.isFinite(f)) free += f
    }
    return { has, balance, equity, profit, free }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts])

  return (
    <div className="screen">
      <section className="panel">
        <div className="label-sm">Jami equity<InfoTip term="equity" /></div>
        <div className="big-num">{loading ? '…' : totals.has ? usd(totals.equity) : '—'}</div>
        <div className={`label-sm ${totals.profit >= 0 ? 'up' : 'down'}`} style={{ marginTop: 4 }}>
          Ochiq P&amp;L<InfoTip term="openpl" />: {loading ? '…' : signed(totals.profit)}
        </div>
        <div className="pf-stats">
          <div><small>Balans</small><b>{loading ? '…' : totals.has ? usd(totals.balance) : '—'}</b></div>
          <div><small>Bo‘sh marja<InfoTip term="freemargin" /></small><b>{loading ? '…' : totals.has ? usd(totals.free) : '—'}</b></div>
          <div><small>Hisoblar</small><b>{loading ? '…' : accounts.length}</b></div>
        </div>
      </section>

      <div className="note info">
        <span>ℹ️</span>
        <span>Pul ilovada saqlanmaydi, u brokerdagi hisobingizda turadi. Depozit va yechishni broker kabinetida qiling. CopyFX pul yechish huquqini hech qachon so‘ramaydi.</span>
      </div>

      {loading && <div className="dash-skeleton" style={{ height: 120 }} />}

      {!loading && accounts.length === 0 && (
        <div className="dash-empty">
          <strong>Hali hisob ulanmagan</strong>
          <p>Ulangan MT5 hisoblaringiz, balans va ochiq bitimlar shu yerda ko‘rinadi.</p>
        </div>
      )}

      {accounts.length > 0 && (
        <div className="section-head"><h3>Ulangan hisoblar ({accounts.length})</h3></div>
      )}

      {accounts.map((account) => (
        <div className="portfolio-account" key={account.id}>
          <div className="portfolio-account-head">
            <strong>{account.role === 'trader' ? 'Treyder' : 'Follower'} · {account.accountType !== 'demo' ? <span className="account-live">{account.accountType.toUpperCase()}</span> : account.accountType.toUpperCase()}</strong>
            <span className={`mt5-status ${STATUS_CLASS[account.status]}`}>{STATUS_LABEL[account.status]}</span>
          </div>
          <div className="portfolio-account-meta">
            <small>{account.loginMasked} · {account.server}</small>
            <small>{accountBalance(account)}</small>
          </div>
          <div className="portfolio-account-actions">
            <button className="cmd-btn" type="button" disabled={accountBusy} onClick={() => void toggleRole(account)}>
              {account.role === 'trader' ? 'Follower qilish' : 'Treyder qilish'}
            </button>
            {confirmDelete === account.id ? (
              <>
                <span>O‘chirilsinmi?</span>
                <button className="cmd-btn cmd-save" type="button" disabled={accountBusy} onClick={() => void removeAccount(account.id)}>Ha, o‘chirish</button>
                <button className="cmd-btn" type="button" onClick={() => setConfirmDelete(null)}>Yo‘q</button>
              </>
            ) : (
              <button className="cmd-btn" type="button" onClick={() => setConfirmDelete(account.id)}>O‘chirish</button>
            )}
          </div>
          {account.statusMessage && <small className="portfolio-account-status">{account.statusMessage}</small>}
          {(account.positions?.length ?? 0) > 0 && (
            <div className="portfolio-positions">
              <div className="portfolio-positions-head">
                <span>Ochiq pozitsiyalar ({account.positions!.length})</span>
                {account.profit != null && (
                  <strong className={account.profit >= 0 ? 'up' : 'down'}>
                    {account.profit >= 0 ? '+' : ''}{money(Number(account.profit) || 0, 2)} {account.currency || ''}
                  </strong>
                )}
              </div>
              {account.positions!.map((pos) => {
                const isBuy = pos.type === 0
                const isCopy = pos.magic === 770077 || String(pos.comment || '').startsWith('LF:')
                const originEmoji = account.role === 'trader' || isCopy ? '🤖' : '🙋'
                const rowKey = `${account.id}:${pos.ticket}`
                return (
                  <Fragment key={pos.ticket}>
                    <button
                      type="button"
                      className="pos-row pos-row-btn"
                      onClick={() => setExpandedKey((prev) => (prev === rowKey ? null : rowKey))}
                    >
                      <span className={`pos-side ${isBuy ? 'buy' : 'sell'}`}>{isBuy ? 'BUY' : 'SELL'}</span>
                      <span className="pos-symbol">
                        <span aria-hidden="true">{originEmoji}</span> {pos.symbol}
                        {isCopy && <em className="pos-copy">nusxa</em>}
                      </span>
                      <span className="pos-vol">{pos.volume} lot</span>
                      <span className="pos-price">{pos.price_open}</span>
                      <strong className={pos.profit >= 0 ? 'up' : 'down'}>
                        {pos.profit >= 0 ? '+' : ''}{money(Number(pos.profit) || 0, 2)}
                      </strong>
                      <span className="pos-open" aria-hidden="true">{expandedKey === rowKey ? '‹' : '›'}</span>
                    </button>
                    {expandedKey === rowKey && <LiveChart accountId={account.id} ticket={pos.ticket} />}
                  </Fragment>
                )
              })}
            </div>
          )}
          {(account.positions?.length ?? 0) > 0 && (
            <div className="portfolio-actions">
              {confirmCmd?.accountId === account.id ? (
                <>
                  <span className="portfolio-actions-label">
                    {confirmCmd.type === 'close_all'
                      ? (account.role === 'copier' ? 'Nusxa qilingan barcha bitimlar yopilsinmi?' : 'Barcha ochiq bitimlar yopilsinmi?')
                      : 'SL ochilgan narx tepasiga ko‘tarilsinmi? (XAVFSIZ)'}
                  </span>
                  <button
                    className="cmd-btn cmd-danger"
                    type="button"
                    disabled={cmdBusy}
                    onClick={() => void runCommand(account, confirmCmd.type)}
                  >
                    {confirmCmd.type === 'close_all' ? 'Ha, yopish' : 'Ha, XAVFSIZ'}
                  </button>
                  <button className="cmd-btn" type="button" onClick={() => setConfirmCmd(null)}>Yo‘q</button>
                </>
              ) : (
                <>
                  <button
                    className="cmd-btn cmd-save"
                    type="button"
                    onClick={() => setConfirmCmd({ accountId: account.id, type: 'close_all' })}
                  >
                    💾 SAVE{account.role === 'copier' ? ' — nusxalarni yopish' : ' — yopish'}
                  </button>
                  {account.role === 'trader' && (
                    <button
                      className="cmd-btn cmd-safe"
                      type="button"
                      onClick={() => setConfirmCmd({ accountId: account.id, type: 'breakeven' })}
                    >
                      🛡️ XAVFSIZ
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {cmdFeedback[account.id] && <small className="portfolio-cmd-feedback">{cmdFeedback[account.id]}</small>}
          {account.role === 'copier' && (
            <CopySettings
              key={account.id}
              account={account}
              traderBalance={traderAccount?.balance ?? null}
              traderCurrency={traderAccount?.currency ?? null}
              traderAccounts={accounts.filter((a) => a.role === 'trader')}
              onSaved={() => setReloadKey((value) => value + 1)}
            />
          )}
        </div>
      ))}


      {accounts.length > 0 && !traderAccount && (
        <p className="mt5-error">Treyder hisobi belgilanmagan — nusxa ochish uchun bitta hisobni Treyder qiling.</p>
      )}
      {accounts.length > 0 && copierAccounts.length === 0 && (
        <p className="mt5-error">Follower hisobi ulanmagan — nusxa qabul qiluvchi hisob kerak.</p>
      )}
      {copierAccounts.length > 0 && !bothLive && (
        <p className="mt5-note">Ikkala hisob ham “Ishlayapti” bo‘lishi kerak. Holat bir necha soniyada yangilanadi.</p>
      )}

      <p className="label-sm" style={{ textAlign: 'center', lineHeight: 1.5, marginTop: 16 }}>
        Forex savdosi yuqori xavfli. O‘tgan natija kelajakni kafolatlamaydi.
      </p>
    </div>
  )
}
