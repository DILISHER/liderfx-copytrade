import { Fragment, useEffect, useMemo, useState } from 'react'
import { CopyHelp } from './CopyHelp'
import { CopySettings } from './CopySettings'
import { RiskGuide } from './RiskGuide'
import { Icon } from './Icons'
import { InfoTip } from './InfoTip'
import { LiveChart } from './LiveChart'
import { getBackendSession, getMt5Command, listMt5Accounts, normalizeBalance, sendMt5Command, setMt5AccountRole, unlinkMt5Account, waitForBackendSession, type Mt5Account } from '../backend'
import { money } from '../utils/format'
import { useRegRole } from '../hooks/useRegRole'
import { useCountUp } from '../hooks/useCountUp'

// Portfel = ulangan MT5 hisoblar: umumiy balans/equity (broker balansi) va har bir hisob boshqaruvi.
// Pul ilovada emas, brokerda turadi: depozit va yechish faqat broker kabinetida.

const STATUS_LABEL: Record<Mt5Account['status'], string> = {
  pending: 'Kutilmoqda',
  deployed: 'Ishlayabdi',
  error: 'Xato',
  stopped: 'To‘xtagan',
}

const usd = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const SHARE_COLORS = ['#3d7bff', '#2fbf86', '#f0a63a', '#a76bff', '#ef6b8a']
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`

export function Portfolio() {
  const registeredTrader = useRegRole() === 'trader'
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

  // Umumiy ko'rsatkichlar: treyderda hamma hisoblari, boshqalarda follower (pul qo'yilgan) hisoblar; USD da.
  const capital = registeredTrader || copierAccounts.length === 0 ? accounts : copierAccounts
  const totals = useMemo(() => {
    let balance = 0, equity = 0, profit = 0, free = 0, has = false
    for (const a of capital) {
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
  }, [accounts, registeredTrader])

  const shownBalance = useCountUp(totals.balance)
  const profitPct = totals.balance > 0 ? (totals.profit / totals.balance) * 100 : 0
  // Kapital taqsimoti: har bir follower hisobining jami equity'dagi ulushi.
  const shares = capital
    .map((a) => ({ id: a.id, name: a.loginMasked, value: Math.max(0, normalizeBalance(a.equity ?? a.balance, a.currency) || 0) }))
    .filter((x) => x.value > 0)
  const shareColor = (i: number) => SHARE_COLORS[i % SHARE_COLORS.length]

  // Risk paneli hisobga bog‘liq emas: hisob o‘chirilsa ham joyida qoladi.
  const riskAccount = copierAccounts[0] ?? accounts[0]

  return (
    <div className="screen pf2">
      <section className="pf-hero">
        <div className="pf-hero-label">Jami balans</div>
        <div className="pf-hero-num">{loading ? '…' : totals.has ? usd(shownBalance) : '—'}</div>
        <div className={`pf-chip ${totals.profit >= 0 ? 'up' : 'down'}`}>
          Ochiq P&amp;L<InfoTip term="openpl" />
          <b>{loading ? '…' : `${signed(totals.profit)} · ${totals.profit >= 0 ? '+' : '−'}${Math.abs(profitPct).toFixed(2)}%`}</b>
        </div>
        {shares.length > 1 && (
          <div className="pf-share">
            <div className="pf-bar" aria-hidden="true">
              {shares.map((x, i) => <i key={x.id} style={{ flexGrow: x.value, background: shareColor(i) }} />)}
            </div>
            <ul>
              {shares.map((x, i) => (
                <li key={x.id}><i style={{ background: shareColor(i) }} /><span>{x.name}</span><b>{Math.round((x.value / shares.reduce((t, y) => t + y.value, 0)) * 100)}%</b></li>
              ))}
            </ul>
          </div>
        )}
        <div className="pf-row">
          <div><small>Equity<InfoTip term="equity" /></small><b>{loading ? '…' : totals.has ? usd(totals.equity) : '—'}</b></div>
          <div><small>Bo‘sh marja<InfoTip term="freemargin" /></small><b>{loading ? '…' : totals.has ? usd(totals.free) : '—'}</b></div>
          <div><small>Hisoblar</small><b>{loading ? '…' : accounts.length}</b></div>
        </div>
      </section>

      <p className="pf-safe">
        <Icon name="shield" size={16} />
        <span>Pul ilovada saqlanmaydi, u brokerdagi hisobingizda turadi. Depozit va yechishni broker kabinetida qiling. CopyFX pul yechish huquqini hech qachon so‘ramaydi.</span>
      </p>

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

      {accounts.map((account) => {
        const isTrader = account.role === 'trader'
        const eq = normalizeBalance(account.equity ?? account.balance, account.currency)
        const bal = normalizeBalance(account.balance, account.currency)
        const open = normalizeBalance(account.profit ?? 0, account.currency) || 0
        const positions = account.positions ?? []
        const confirming = confirmCmd?.accountId === account.id ? confirmCmd : null
        return (
          <section className={`panel acct ${isTrader ? 'is-trader' : 'is-copier'}`} key={account.id}>
            <div className="acct-head">
              <span className="ico"><Icon name={isTrader ? 'trophy' : 'copy'} size={17} /></span>
              <div className="acct-id">
                <strong>{account.loginMasked}</strong>
                <small>{account.server}</small>
              </div>
              <span className={`badge ${account.paused ? '' : account.status === 'deployed' ? 'ok' : account.status === 'error' ? 'live' : 'warn'}`}>
                {account.paused ? 'Pauza' : STATUS_LABEL[account.status]}
              </span>
            </div>

            <div className="acct-money">
              <div>
                <small>Equity</small>
                <b>{usd(eq)}</b>
                <span>Balans {usd(bal)}</span>
              </div>
              <div className={`pf-chip ${open >= 0 ? 'up' : 'down'}`}>Ochiq P&amp;L<b>{signed(open)}</b></div>
            </div>
            {account.statusMessage && <p className="acct-msg">{account.statusMessage}</p>}

            {!(registeredTrader && isTrader) && (<>
              <div className="acct-row">
                <span className="acct-row-label">Hisob roli</span>
                <div className="seg seg-sm" role="radiogroup" aria-label="Hisob roli">
                  <button type="button" role="radio" aria-checked={isTrader} className={isTrader ? 'active' : ''} disabled={accountBusy} onClick={() => { if (!isTrader) void toggleRole(account) }}>Treyder</button>
                  <button type="button" role="radio" aria-checked={!isTrader} className={!isTrader ? 'active' : ''} disabled={accountBusy} onClick={() => { if (isTrader) void toggleRole(account) }}>Nusxalovchi</button>
                </div>
              </div>
              <p className="cfx-hint" style={{ marginTop: 6 }}>
                {isTrader ? 'Treyder: bu hisobdagi bitimlar followerlarga nusxalanadi.' : 'Nusxalovchi: bitimlar shu hisobda nusxalanadi.'}
              </p>
            </>)}

            {positions.length > 0 && (
              <div className="acct-pos">
                <div className="acct-pos-head">
                  <span>Ochiq pozitsiyalar ({positions.length})</span>
                  <strong className={open >= 0 ? 'up' : 'down'}>{signed(open)}</strong>
                </div>
                {positions.map((pos) => {
                  const buy = pos.type === 0
                  const isCopy = pos.magic === 770077 || String(pos.comment || '').startsWith('LF:')
                  const rowKey = `${account.id}:${pos.ticket}`
                  const pnl = normalizeBalance(Number(pos.profit) || 0, account.currency) || 0
                  return (
                    <Fragment key={pos.ticket}>
                      <button type="button" className="cfx-trade" onClick={() => setExpandedKey((prev) => (prev === rowKey ? null : rowKey))}>
                        <span className={`pos-side ${buy ? 'buy' : 'sell'}`}>{buy ? 'BUY' : 'SELL'}</span>
                        <div>
                          <strong>{pos.symbol}{isCopy && <em className="pos-copy" style={{ marginLeft: 6 }}>nusxa</em>}</strong>
                          <small>{pos.volume} lot · {pos.price_open} → {pos.price_current}</small>
                        </div>
                        <strong className={pnl >= 0 ? 'up' : 'down'}>{signed(pnl)}</strong>
                      </button>
                      {expandedKey === rowKey && <LiveChart accountId={account.id} ticket={pos.ticket} />}
                    </Fragment>
                  )
                })}

                {confirming ? (
                  <div className="acct-confirm">
                    <p>
                      {confirming.type === 'close_all'
                        ? (isTrader ? 'Barcha ochiq bitimlar yopilsinmi?' : 'Nusxa qilingan barcha bitimlar yopilsinmi?')
                        : 'Stop-loss ochilgan narxga ko‘tarilsinmi? (XAVFSIZ)'}
                    </p>
                    <div className="acct-btns">
                      <button className="btn-small danger" type="button" disabled={cmdBusy} onClick={() => void runCommand(account, confirming.type)}>
                        {confirming.type === 'close_all' ? 'Ha, yopish' : 'Ha, bajarish'}
                      </button>
                      <button className="btn-small outline neutral" type="button" onClick={() => setConfirmCmd(null)}>Bekor qilish</button>
                    </div>
                  </div>
                ) : (
                  <div className="acct-btns">
                    <button className="btn-small danger soft" type="button" onClick={() => setConfirmCmd({ accountId: account.id, type: 'close_all' })}>
                      <Icon name="close" size={14} /> {isTrader ? 'Hammasini yopish (SAVE)' : 'Nusxalarni yopish (SAVE)'}
                    </button>
                    {isTrader && (
                      <button className="btn-small outline neutral" type="button" onClick={() => setConfirmCmd({ accountId: account.id, type: 'breakeven' })}>
                        <Icon name="shield" size={14} /> Xavfsiz (SL kirishga)
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {cmdFeedback[account.id] && <p className="acct-msg">{cmdFeedback[account.id]}</p>}

            {!isTrader && (
              <CopySettings
                key={account.id}
                account={account}
                traderBalance={traderAccount?.balance ?? null}
                traderCurrency={traderAccount?.currency ?? null}
                traderAccounts={accounts.filter((a) => a.role === 'trader')}
                onSaved={() => setReloadKey((value) => value + 1)}
              />
            )}

            <div className="acct-foot">
              {confirmDelete === account.id ? (
                <>
                  <span>Hisob o‘chirilsinmi?</span>
                  <button className="btn-small danger" type="button" disabled={accountBusy} onClick={() => void removeAccount(account.id)}>Ha, o‘chirish</button>
                  <button className="btn-small outline neutral" type="button" onClick={() => setConfirmDelete(null)}>Yo‘q</button>
                </>
              ) : (
                <button className="link-btn danger-link" type="button" onClick={() => setConfirmDelete(account.id)}>Hisobni o‘chirish</button>
              )}
            </div>
          </section>
        )
      })}

      {accounts.length > 0 && !traderAccount && (
        <p className="mt5-error">Treyder hisobi belgilanmagan — nusxa ochish uchun bitta hisobni Treyder qiling.</p>
      )}
      {accounts.length > 0 && copierAccounts.length === 0 && !registeredTrader && (
        <p className="mt5-error">Nusxalovchi hisobi ulanmagan — nusxa qabul qiluvchi hisob kerak.</p>
      )}
      {copierAccounts.length > 0 && !bothLive && (
        <p className="mt5-note">Ikkala hisob ham “Ishlayabdi” bo‘lishi kerak. Holat bir necha soniyada yangilanadi.</p>
      )}

      {!loading && (
        <>
          <div className="section-head"><h3>Qo‘llanma va kalkulyator</h3></div>
          <CopyHelp />
          <RiskGuide
            balance={riskAccount?.balance == null ? null : normalizeBalance(riskAccount.balance, riskAccount.currency)}
            cent={riskAccount ? normalizeBalance(1, riskAccount.currency) < 1 : false}
          />
        </>
      )}

    </div>
  )
}
