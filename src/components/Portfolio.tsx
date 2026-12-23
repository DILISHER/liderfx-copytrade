import { Fragment, useEffect, useState } from 'react'
import { CopyHelp } from './CopyHelp'
import { CopySettings } from './CopySettings'
import { RiskGuide } from './RiskGuide'
import { Icon } from './Icons'
import { LiveChart } from './LiveChart'
import { backendGetState, getBackendSession, getMt5Command, listMt5Accounts, listPublicTraders, normalizeBalance, sendMt5Command, setMt5AccountPaused, unlinkMt5Account, waitForBackendSession, type Mt5Account, type PublicTrader } from '../backend'
import { money } from '../utils/format'
import { useRegRole } from '../hooks/useRegRole'
import { loadSaved, mergeSaved, savedId } from '../utils/savedAccounts'

// Portfel = ulangan MT5 hisoblar va har birining boshqaruvi. Umumiy balans faqat o'z hisoblariga nusxalaganda chiqadi.
// Pul ilovada emas, brokerda turadi: depozit va yechish faqat broker kabinetida.

const STATUS_LABEL: Record<Mt5Account['status'], string> = {
  pending: 'Kutilmoqda',
  deployed: 'Ishlayabdi',
  error: 'Xato',
  stopped: 'To‘xtagan',
}

const usd = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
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
  const [saved, setSaved] = useState(loadSaved)
  const [directory, setDirectory] = useState<PublicTrader[]>([])

  // Foydalanuvchi hisoblarga bergan nomlar va treyderlar nomi.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(20000)
      const token = getBackendSession()
      if (!token) return
      const remote = await backendGetState(token, 'ct_saved_accounts_v1').catch(() => undefined)
      if (!cancelled) setSaved(mergeSaved(loadSaved(), remote, []))
      const traders = await listPublicTraders().catch(() => [])
      if (!cancelled) setDirectory(traders)
    })()
    return () => { cancelled = true }
  }, [])

  const togglePause = async (account: Mt5Account) => {
    setAccountBusy(true)
    try {
      await setMt5AccountPaused(account.id, !account.paused)
      setAccounts((list) => list.map((a) => (a.id === account.id ? { ...a, paused: !account.paused } : a)))
      setCmdFeedback((prev) => ({ ...prev, [account.id]: '' }))
    } catch (error) {
      setCmdFeedback((prev) => ({ ...prev, [account.id]: error instanceof Error ? error.message : 'Pauza o‘zgartirilmadi' }))
    } finally {
      setAccountBusy(false)
    }
  }

  const nameOf = (account: Mt5Account) => saved.find((item) => savedId(item) === savedId(account))?.name || `Hisob ${account.loginMasked}`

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

  const copierAccounts = accounts.filter((account) => account.role === 'copier')
  // O'z hisobiga nusxalash: nusxalovchi o'z treyder hisobini kuzatsa (yoki hali hech kimni tanlamagan bo'lsa).
  const ownTraders = accounts.filter((account) => account.role === 'trader')
  const followsOwn = (copier: Mt5Account, id: string) => !copier.followTraderIds?.length || copier.followTraderIds.includes(id)
  const selfCopiers = copierAccounts.filter((c) => ownTraders.some((t) => followsOwn(c, t.id)))
  const selfAccounts = selfCopiers.length ? [...ownTraders.filter((t) => selfCopiers.some((c) => followsOwn(c, t.id))), ...selfCopiers] : []
  const bothLive = selfAccounts.some((a) => a.role === 'trader' && a.status === 'deployed') &&
    selfCopiers.some((account) => account.status === 'deployed')
  const sum = (pick: (a: Mt5Account) => number | null | undefined) =>
    selfAccounts.reduce((total, a) => total + (normalizeBalance(pick(a), a.currency) || 0), 0)
  const selfProfit = sum((a) => a.profit ?? 0)

  // Risk paneli hisobga bog‘liq emas: hisob o‘chirilsa ham joyida qoladi.
  const riskAccount = copierAccounts[0] ?? accounts[0]

  return (
    <div className="screen pf2">
      {selfAccounts.length > 0 && (
        <section className="pf-mini">
          <span className="pf-mini-ico"><Icon name="copy" size={16} /></span>
          <div>
            <small>O‘z hisoblaringiz · {selfAccounts.length} ta</small>
            <b>{usd(sum((a) => a.balance))}</b>
            <span>Equity {usd(sum((a) => a.equity ?? a.balance))}</span>
          </div>
          <div className={`pf-chip ${selfProfit >= 0 ? 'up' : 'down'}`}>Ochiq P&amp;L<b>{signed(selfProfit)}</b></div>
        </section>
      )}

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
        const chosenIds = account.followTraderIds ?? []
        const chosenNames = chosenIds.map((id) => {
          const own = accounts.find((a) => a.id === id)
          if (own) return nameOf(own)
          const pub = directory.find((t) => t.id === id)
          return pub ? pub.ownerName || pub.loginMasked : 'Treyder'
        })
        // Lot hisobi uchun: kuzatilayotgan o'z treyder hisobi.
        const ownSource = isTrader ? undefined : ownTraders.find((t) => followsOwn(account, t.id))
        return (
          <section className={`panel acct ${isTrader ? 'is-trader' : 'is-copier'}`} key={account.id}>
            <div className="acct-head">
              <span className="ico"><Icon name={isTrader ? 'trophy' : 'copy'} size={17} /></span>
              <div className="acct-id">
                <strong>{nameOf(account)}</strong>
                <small>{account.server} · {account.loginMasked}</small>
              </div>
              {!isTrader && (
                <input type="checkbox" className="sw" checked={!account.paused} disabled={accountBusy} onChange={() => void togglePause(account)} aria-label="Nusxalashni yoqish yoki to‘xtatish" />
              )}
            </div>
            <div className="acct-tags">
              <span className="acct-role">{isTrader ? 'Treyder' : 'Nusxalovchi'}</span>
              <span className={`badge ${account.status === 'deployed' ? 'ok' : account.status === 'error' ? 'live' : 'warn'}`}>{STATUS_LABEL[account.status]}</span>
              {!isTrader && <span className="acct-copy-state">{account.paused ? 'Nusxalash to‘xtatilgan' : 'Nusxalash yoqilgan'}</span>}
            </div>
            {!isTrader && (
              <p className="acct-chosen">
                {chosenIds.length
                  ? <><Icon name="lock" size={12} /> Tanlangan treyder: <b>{chosenNames.join(', ')}</b></>
                  : ownSource
                    ? <>Treyder: <b>{nameOf(ownSource)}</b> (o‘z hisobingiz)</>
                    : 'Treyder tanlanmagan. Treyderlar bo‘limida tanlang.'}
              </p>
            )}

            <div className="acct-money">
              <div>
                <small>Equity</small>
                <b>{usd(eq)}</b>
                <span>Balans {usd(bal)}</span>
              </div>
              <div className={`pf-chip ${open >= 0 ? 'up' : 'down'}`}>Ochiq P&amp;L<b>{signed(open)}</b></div>
            </div>
            {account.statusMessage && <p className="acct-msg">{account.statusMessage}</p>}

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
                traderBalance={ownSource?.balance ?? null}
                traderCurrency={ownSource?.currency ?? null}
                traderAccounts={ownTraders}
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
                <button className="acct-trash" type="button" aria-label="Hisobni o‘chirish" title="Hisobni o‘chirish" onClick={() => setConfirmDelete(account.id)}><Icon name="trash" size={18} /></button>
              )}
            </div>
          </section>
        )
      })}

      {accounts.length > 0 && copierAccounts.length === 0 && !registeredTrader && (
        <p className="mt5-error">Nusxalovchi hisobi ulanmagan — nusxa qabul qiluvchi hisob kerak.</p>
      )}
      {selfCopiers.length > 0 && !bothLive && (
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
