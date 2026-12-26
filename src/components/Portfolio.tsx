import { Fragment, useEffect, useState } from 'react'
import { OWN_STOPS_WARNING } from './TradeCard'
import { CopyHelp } from './CopyHelp'
import { CopySettings } from './CopySettings'
import { RiskGuide } from './RiskGuide'
import { Icon } from './Icons'
import { LiveChart } from './LiveChart'
import { ChartLook } from './ChartLook'
import { backendGetState, getBackendSession, getMt5Command, listMt5Accounts, listPublicTraders, peekMt5Accounts, peekPublicTraders, normalizeBalance, sendMt5Command, setMt5AccountPaused, unlinkMt5Account, waitForBackendSession, type Mt5Account, type PublicTrader } from '../backend'
import { money } from '../utils/format'
import { useRegRole } from '../hooks/useRegRole'
import { loadSaved, mergeSaved, savedId, savedPending } from '../utils/savedAccounts'

// Portfel = ulangan MT5 hisoblar. Nusxalovchi kartasi: kimdan nusxalayotgani, o'z hisobi, lot va risk.
// Pul ilovada emas, brokerda turadi (bu yozuv Yordam → Xavfsizlikda).

// Agent har 15 soniyada yangilab turadi; 2 daqiqa jim bo'lsa, kompyuter bilan aloqa yo'q.
const STALE_MS = 120_000

// Hisob nega ishlamayapti (ishlayotgan bo'lsa null).
function accountProblem(account: Mt5Account) {
  if (account.status === 'pending') return 'Hisob MT5 ga ulanmoqda, biroz kuting.'
  if (account.status !== 'deployed') return account.statusMessage || 'Hisob MT5 ga ulanmagan.'
  const seen = account.positionsUpdatedAt ? Date.parse(account.positionsUpdatedAt) : NaN
  if (Number.isFinite(seen) && Date.now() - seen > STALE_MS) return 'Hisob bilan aloqa yo‘q. Birozdan keyin qayta tekshiring.'
  return null
}

const usd = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `$${money(v, 2)}`)
const signed = (v: number) => `${v >= 0 ? '+' : '−'}$${money(Math.abs(v), 2)}`

export function Portfolio() {
  const registeredTrader = useRegRole() === 'trader'
  const [accounts, setAccounts] = useState<Mt5Account[]>(() => peekMt5Accounts() ?? [])
  const [loading, setLoading] = useState(() => !peekMt5Accounts())
  const [fresh, setFresh] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [confirmCmd, setConfirmCmd] = useState<{ accountId: string; type: 'close_all' | 'breakeven' } | null>(null)
  const [cmdFeedback, setCmdFeedback] = useState<Record<string, string>>({})
  const [cmdBusy, setCmdBusy] = useState(false)
  // Bitta bitimni yopishni tasdiqlash: 'hisob:ticket'.
  const [closeKey, setCloseKey] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [accountBusy, setAccountBusy] = useState(false)
  const [saved, setSaved] = useState(loadSaved)
  // Yorliq bosilganda ochiladigan izoh.
  const [info, setInfo] = useState<{ id: string; kind: 'role' | 'status' } | null>(null)
  const toggleInfo = (id: string, kind: 'role' | 'status') => setInfo((prev) => (prev?.id === id && prev.kind === kind ? null : { id, kind }))
  const [directory, setDirectory] = useState<PublicTrader[]>(() => peekPublicTraders() ?? [])

  // Foydalanuvchi hisoblarga bergan nomlar va treyderlar nomi.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(20000)
      const token = getBackendSession()
      if (!token) return
      const remote = await backendGetState(token, 'ct_saved_accounts_v1').catch(() => undefined)
      if (!cancelled) setSaved(mergeSaved(loadSaved(), savedPending() ? undefined : remote, []))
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
  const runCommand = async (account: Mt5Account, type: 'close_all' | 'breakeven' | 'close', ticket?: number) => {
    setConfirmCmd(null)
    setCloseKey(null)
    setCmdBusy(true)
    setCmdFeedback((prev) => ({ ...prev, [account.id]: 'Buyruq yuborilmoqda…' }))
    try {
      const id = await sendMt5Command(account.id, type, ticket)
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
        if (!cancelled) { setAccounts(data.accounts); setFresh(true) }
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
  const ownTraders = accounts.filter((account) => account.role === 'trader')

  // Risk paneli hisobga bog‘liq emas: hisob o‘chirilsa ham joyida qoladi.
  const riskAccount = copierAccounts[0] ?? accounts[0]

  return (
    <div className="screen pf2">
      {loading && <div className="dash-skeleton" style={{ height: 120 }} />}

      {!loading && accounts.length === 0 && (
        <div className="dash-empty">
          <strong>Hali hisob ulanmagan</strong>
          <p>Ulangan MT5 hisoblaringiz, balans va ochiq bitimlar shu yerda ko‘rinadi.</p>
        </div>
      )}

      {accounts.length > 0 && (
        <div className="section-head"><h3>Ulangan hisoblar ({accounts.length})</h3>{!fresh && accounts.length > 0 && <small className="cap-updating">yangilanmoqda…</small>}</div>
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
        const source = chosenNames.join(', ')
        const ownSource = ownTraders.find((t) => chosenIds.includes(t.id))
        const problem = isTrader
          ? accountProblem(account)
          : !source ? 'Treyder tanlanmagan. Treyderlar bo‘limida tanlang.'
          : account.paused ? 'Nusxalash o‘chirilgan. Tepadagi tugma bilan yoqing.'
          : accountProblem(account) ?? (ownSource && accountProblem(ownSource) ? `Treyder hisobi (${nameOf(ownSource)}) hozir ishlamayapti.` : null)
        const chips = (
          <div className="cp-chips">
            <button type="button" className={isTrader ? 'cp-chip role' : 'cp-chip role copy'} aria-expanded={info?.id === account.id && info.kind === 'role'} onClick={() => toggleInfo(account.id, 'role')}>
              {isTrader ? 'Treyder' : 'Nusxalanayotgan hisob'}<i aria-hidden="true">i</i>
            </button>
            {problem ? (
              <button type="button" className="cp-chip off" aria-expanded={info?.id === account.id && info.kind === 'status'} onClick={() => toggleInfo(account.id, 'status')}>
                Ishlamayabdi<i aria-hidden="true">i</i>
              </button>
            ) : <span className="badge ok">Ishlayabdi</span>}
          </div>
        )
        const explain = info?.id === account.id && (info.kind === 'role' || problem) && (
          <p className="cp-explain" role="status">
            {info.kind === 'role'
              ? isTrader
                ? `Bu treyder hisobi: undagi bitimlar uni tanlagan hisoblarga nusxalanadi.`
                : source
                  ? `«${nameOf(account)}» hisobiga ${source} bitimlari nusxalanadi.`
                  : `«${nameOf(account)}» hisobiga hali hech kimning bitimi nusxalanmaydi.`
              : `Ishlamayabdi: ${problem}`}
            {info.kind === 'status' && (
              <span>{isTrader
                ? 'Qachon ishlaydi: hisob ulangan bo‘lsa.'
                : 'Qachon ishlaydi: tugma yoqilgan, treyder tanlangan va hisob ulangan bo‘lsa.'}</span>
            )}
          </p>
        )
        const trash = (
          <button className="acct-trash" type="button" aria-label="Hisobni o‘chirish" title="Hisobni o‘chirish" onClick={() => setConfirmDelete(account.id)}><Icon name="trash" size={18} /></button>
        )
        const confirmRow = (
          <div className="acct-foot">
            <span>Hisob o‘chirilsinmi?</span>
            <button className="btn-small danger" type="button" disabled={accountBusy} onClick={() => void removeAccount(account.id)}>Ha, o‘chirish</button>
            <button className="btn-small outline neutral" type="button" onClick={() => setConfirmDelete(null)}>Yo‘q</button>
          </div>
        )
        return (
          <section className={`panel acct ${isTrader ? 'is-trader' : 'is-copier'}`} key={account.id}>
            {isTrader ? (<>
              <div className="acct-head">
                <span className="ico"><Icon name="trophy" size={17} /></span>
                <div className="acct-id">
                  <strong>{nameOf(account)}</strong>
                  <small>{account.server}</small>
                  {!nameOf(account).includes(account.loginMasked) && <small>{account.loginMasked}</small>}
                </div>
                {chips}
              </div>
              {explain}
              <div className="acct-money">
                <div>
                  <small>Equity</small>
                  <b>{usd(eq)}</b>
                  <span>Balans {usd(bal)}</span>
                </div>
                <div className={`pf-chip ${open >= 0 ? 'up' : 'down'}`}>Ochiq P&amp;L<b>{signed(open)}</b></div>
              </div>
            </>) : (<>
              <div className="cp-head">
                <span className="cp-avatar">{source ? source.slice(0, 2).toUpperCase() : '?'}</span>
                <div className="acct-id">
                  <strong className="cp-balance">{usd(bal)}</strong>
                  <small>{!source ? 'Hech kimni nusxalamayapsiz' : problem ? `${source}dan hozir nusxalanmayapti` : `${source}dan nusxalayapsiz`}</small>
                </div>
                {source && (
                  <input type="checkbox" className="sw sw-sm" checked={!account.paused} disabled={accountBusy} onChange={() => void togglePause(account)} aria-label="Nusxalashni yoqish yoki to‘xtatish" />
                )}
              </div>
              <div className="cp-me">
                <div className="acct-id">
                  <strong>{nameOf(account)}</strong>
                  <small>{account.server}</small>
                  {!nameOf(account).includes(account.loginMasked) && <small>{account.loginMasked}</small>}
                </div>
                {chips}
              </div>
              {explain}
            </>)}
            {account.status === 'error' && account.statusMessage && <p className="acct-msg">{account.statusMessage}</p>}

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
                      <div className="pos-line">
                      <button type="button" className="cfx-trade" onClick={() => setExpandedKey((prev) => (prev === rowKey ? null : rowKey))}>
                        <span className={`pos-side ${buy ? 'buy' : 'sell'}`}>{buy ? 'BUY' : 'SELL'}</span>
                        <div>
                          <strong>{pos.symbol}{isCopy && <em className="pos-copy" style={{ marginLeft: 6 }}>nusxa</em>}</strong>
                          <small>{pos.volume} lot · {pos.price_open} → {pos.price_current}</small>
                        </div>
                        <strong className={pnl >= 0 ? 'up' : 'down'}>{signed(pnl)}</strong>
                      </button>
                      {!isTrader && isCopy && (
                        <button type="button" className="pos-x" aria-label={`${pos.symbol} bitimini yopish`} disabled={cmdBusy} onClick={() => setCloseKey((prev) => (prev === rowKey ? null : rowKey))}>
                          <Icon name="close" size={14} />
                        </button>
                      )}
                      </div>
                      {isCopy && pos.traderClosed && <p className="own-note">🔓 Treyder bitimni yopgan. SL/TP ni o‘zgartirganingiz uchun sizniki ochiq — o‘zingiz yoping.</p>}
                      {isCopy && !pos.traderClosed && pos.detached && <p className="own-note">✋ {OWN_STOPS_WARNING}</p>}
                      {isCopy && Number(pos.late) > 0 && <p className="own-note muted">⏳ Broker narxi farqi sababli {pos.late} soniya kechikib ochilgan.</p>}
                      {closeKey === rowKey && (
                        <div className="pos-ask">
                          <span>Shu bitim yopilsinmi?</span>
                          <button className="btn-small danger" type="button" disabled={cmdBusy} onClick={() => void runCommand(account, 'close', pos.ticket)}>Ha, yopish</button>
                          <button className="btn-small outline neutral" type="button" onClick={() => setCloseKey(null)}>Yo‘q</button>
                        </div>
                      )}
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
                action={confirmDelete === account.id ? undefined : trash}
                onSaved={() => setReloadKey((value) => value + 1)}
              />
            )}

            {isTrader && (
              <ChartLook
                key={account.id}
                account={account}
                action={confirmDelete === account.id ? undefined : trash}
                onSaved={() => setReloadKey((value) => value + 1)}
              />
            )}

            {confirmDelete === account.id && confirmRow}
          </section>
        )
      })}

      {accounts.length > 0 && copierAccounts.length === 0 && !registeredTrader && (
        <p className="mt5-error">Nusxalovchi hisobi ulanmagan — nusxa qabul qiluvchi hisob kerak.</p>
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
