import { Fragment, useEffect, useState } from 'react'
import { Icon } from './Icons'
import { Sparkline } from './Sparkline'
import { CopySettings } from './CopySettings'
import { PortfolioSummary } from './PortfolioSummary'
import { Mt5AccountLink } from './Mt5AccountLink'
import { TradingModeSwitch } from './TradingModeSwitch'
import { LiveChart } from './LiveChart'
import { getBackendSession, getMt5Command, listMt5Accounts, sendMt5Command, setMt5AccountRole, unlinkMt5Account, type Mt5Account } from '../backend'
import { useT } from '../i18n'
import { money, pct } from '../utils/format'
import type { Basket, Copy, Squad, SquadJoin, Trader } from '../types'

interface Props {
  copies: Copy[]
  traders: Trader[]
  baskets: Basket[]
  squads: Squad[]
  joins: SquadJoin[]
  balance: number
  onOpenTrader: (t: Trader) => void
  onStop: (c: Copy) => void
  onStopBasket: (b: Basket) => void
  onLeaveSquad: (s: Squad) => void
  onTopUp: () => void
  onOpenSettings: () => void
  tradingMode: 'demo' | 'live'
  onTradingModeChange: (m: 'demo' | 'live') => void
}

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

function accountBalance(account: Mt5Account) {
  if (account.balance == null || !Number.isFinite(Number(account.balance))) return '—'
  return `${money(Number(account.balance), 2)} ${account.currency || ''}`.trim()
}

export function Portfolio({
  copies, traders, baskets, squads, joins, balance, onOpenTrader, onStop, onStopBasket, onLeaveSquad, onTopUp, tradingMode, onTradingModeChange,
}: Props) {
  const tr = useT()
  const [accounts, setAccounts] = useState<Mt5Account[]>([])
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
    const load = async () => {
      if (!getBackendSession()) return
      try {
        const data = await listMt5Accounts()
        if (!cancelled) setAccounts(data.accounts)
      } catch {
        // Backend vaqtincha javob bermasa, oxirgi ma'lumot qoladi.
      }
    }
    void load()
    const timer = setInterval(() => { void load() }, 5000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [reloadKey])

  // Eski demo yozuvlarida endi mavjud bo'lmagan treyder id (masalan "t3") qolgan.
  // Bunday yozuv t.color ni o'qishda butun Portfelni yiqitgani uchun filtrlaymiz.
  const knownTraders = new Set(traders.map((trader) => trader.id))
  const validCopies = copies.filter((copy) => knownTraders.has(copy.traderId))

  const invested = validCopies.reduce((s, c) => s + c.allocated, 0)
  const current = validCopies.reduce((s, c) => s + c.equity, 0)
  const totalPnl = invested ? ((current - invested) / invested) * 100 : 0
  const netWorth = balance + current
  const equityCurve = [100, 100.4, 99.8, 101.2, 101.9, 101.4, 102.8, 103.1, 102.6, 104.2, 104.9, 104.4, 105.8 + totalPnl]

  const basketGroups = baskets
    .map((b) => {
      const items = validCopies.filter((c) => c.basketId === b.id)
      if (!items.length) return null
      const inv = items.reduce((s, c) => s + c.allocated, 0)
      const eq = items.reduce((s, c) => s + c.equity, 0)
      return { basket: b, items, invested: inv, equity: eq, pnl: inv ? ((eq - inv) / inv) * 100 : 0 }
    })
    .filter((g): g is NonNullable<typeof g> => g !== null)

  const soloCopies = validCopies.filter((c) => !c.basketId)

  const traderAccount = accounts.find((account) => account.role === 'trader')
  const copierAccounts = accounts.filter((account) => account.role === 'copier')
  const hasRealAccounts = accounts.length > 0
  const bothLive = traderAccount?.status === 'deployed' &&
    copierAccounts.some((account) => account.status === 'deployed')
  const riskRatio = traderAccount?.balance && copierAccounts[0]?.balance
    ? (copierAccounts[0].balance / traderAccount.balance) * 100
    : null

  return (
    <div className="screen">
      <TradingModeSwitch tradingMode={tradingMode} onTradingModeChange={onTradingModeChange} />

      {hasRealAccounts ? (
        <>
          <PortfolioSummary
            accounts={accounts.filter((a) => (tradingMode === 'demo' ? a.accountType === 'demo' : a.accountType !== 'demo'))}
            onManage={() => document.getElementById('mt5-accounts')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
          <div className="section-head"><h3>Nusxa holati</h3></div>
          <div className="balance-card">
            <div className="balance-top">
              <span>Follower balansi</span>
              <span className="demo-pill">{copierAccounts[0]?.currency || 'MT5'}</span>
            </div>
            <div className="balance-value">
              {copierAccounts[0] ? accountBalance(copierAccounts[0]) : '—'}
            </div>
            <div className={`balance-pnl ${bothLive ? 'up' : 'down'}`}>
              {bothLive ? 'Nusxa faol · bitimlar avtomatik takrorlanadi' : 'Nusxa hali faol emas'}
              {copierAccounts[0]?.profit != null && (copierAccounts[0]?.positions?.length ?? 0) > 0
                ? ` · suzuvchi ${copierAccounts[0].profit >= 0 ? '+' : ''}${money(Number(copierAccounts[0].profit) || 0, 2)} ${copierAccounts[0].currency || ''}`
                : ''}
            </div>
            <div className="balance-footer">
              <div>
                <small>Treyder balansi</small>
                <strong>{traderAccount ? accountBalance(traderAccount) : '—'}</strong>
              </div>
              <div>
                <small>Risk nisbati</small>
                <strong>{riskRatio == null ? '—' : `${riskRatio.toFixed(1)}%`}</strong>
              </div>
            </div>
          </div>

          <div className="section-title-row" id="mt5-accounts">
            <h3>MT5 hisoblar ({accounts.length})</h3>
            <button className="link-btn" type="button" onClick={() => document.getElementById('mt5-account-link')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>+ Yangi hisob</button>
          </div>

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

          {!traderAccount && (
            <p className="mt5-error">Treyder hisobi belgilanmagan — nusxa ochish uchun bitta hisobni Treyder qiling.</p>
          )}
          {copierAccounts.length === 0 && (
            <p className="mt5-error">Follower hisobi ulanmagan — nusxa qabul qiluvchi hisob qo'shing.</p>
          )}
          {copierAccounts.length > 0 && !bothLive && (
            <p className="mt5-note">
              Ikkala hisob ham “Ishlayapti” bo‘lishi kerak. Holat bir necha soniyada yangilanadi.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="balance-card">
            <div className="balance-top">
              <span>Umumiy balans</span>
              <span className="demo-pill">{tr('demo').toUpperCase()}</span>
            </div>
            <div className="balance-value">${money(netWorth, 2)}</div>
            <div className={`balance-pnl ${totalPnl >= 0 ? 'up' : 'down'}`}>
              {pct(totalPnl)} kopiya daromadi
            </div>
            <Sparkline values={equityCurve} positive={totalPnl >= 0} id="portfolio" height={64} />
            <div className="balance-footer">
              <div><small>Erkin balans</small><strong>${money(balance, 2)}</strong></div>
              <div><small>Kopiyalarga ajratilgan</small><strong>${money(current, 2)}</strong></div>
            </div>
          </div>

          <button className="topup-btn" onClick={onTopUp}>
            <Icon name="plus" size={17} /> Demo balansni to'ldirish (+$1,000)
          </button>

          <div className="portfolio-empty">
            <div className="empty-icon"><Icon name="copy" size={26} /></div>
            <strong>MT5 hisob hali ulanmagan</strong>
            <p>Follower kartasi va hajm sozlamalari shu yerda ko‘rinadi. Hisobni ulash formasi ushbu sahifaning pastida.</p>
            <button className="btn-primary" type="button" onClick={() => document.getElementById('mt5-account-link')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>MT5 hisobni ulash</button>
          </div>

          {basketGroups.length > 0 && (
            <>
              <div className="section-title-row"><h3>Basketlar ({basketGroups.length})</h3></div>
              <div className="card-list">
                {basketGroups.map((g) => (
                  <div className="portfolio-basket" key={g.basket.id}>
                    <div className="basket-head">
                      <div className="avatar sm" style={{ background: `${g.basket.color}22`, borderColor: `${g.basket.color}55` }}>
                        <span>{g.basket.emoji}</span>
                      </div>
                      <div className="basket-id">
                        <strong>{g.basket.name}</strong>
                        <small>{g.items.length} treyder</small>
                      </div>
                      <strong className={g.pnl >= 0 ? 'up' : 'down'}>{pct(g.pnl)}</strong>
                    </div>
                    <div className="portfolio-basket-members">
                      {g.items.map((c) => {
                        const t = traders.find((x) => x.id === c.traderId)
                        if (!t) return null
                        return (
                          <span className="mini-chip" key={c.id}>
                            {t.avatar} {t.name.split(' ')[0]} · ${money(c.allocated)}
                          </span>
                        )
                      })}
                    </div>
                    <div className="copy-foot">
                      <span>Jami: ${money(g.equity, 2)}</span>
                      <button onClick={() => onStopBasket(g.basket)}>Basketni tugatish</button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {joins.length > 0 && (
            <>
              <div className="section-title-row"><h3>Squadlarim ({joins.length})</h3></div>
              <div className="card-list">
                {joins.map((j) => {
                  const s = squads.find((x) => x.id === j.squadId)
                  if (!s) return null
                  return (
                    <div className="squad-join-row" key={j.id}>
                      <div className="avatar sm" style={{ background: `${s.color}22`, borderColor: `${s.color}55` }}>
                        <span>{s.emoji}</span>
                      </div>
                      <div className="basket-id">
                        <strong>{s.name}</strong>
                        <small>Hissangiz: ${money(j.amount)}</small>
                      </div>
                      <button onClick={() => onLeaveSquad(s)}>Chiqish</button>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          <div className="section-title-row">
            <h3>Faol kopiyalar ({soloCopies.length})</h3>
          </div>

          {soloCopies.length === 0 ? (
            <div className="empty-card">
              <div className="empty-icon"><Icon name="copy" size={26} /></div>
              <strong>Hali hech kimni kopiyalamayapsiz</strong>
              <p>Marketplacedan treyder, basket yoki squad tanlab demo rejimda kuzatib borishingiz mumkin.</p>
            </div>
          ) : (
            <div className="card-list">
              {soloCopies.map((c) => {
                const t = traders.find((x) => x.id === c.traderId)
                if (!t) return null
                return (
                  <div className="copy-card" key={c.id}>
                    <button className="copy-main" onClick={() => onOpenTrader(t)}>
                      <div className="avatar sm" style={{ background: `${t.color}22`, borderColor: `${t.color}55` }}>
                        <span>{t.avatar}</span>
                      </div>
                      <div className="copy-id">
                        <strong>{t.name}</strong>
                        <small>{c.startedAt} boshlangan{c.squadId ? ' · squad orqali' : ''}</small>
                      </div>
                      <div className="copy-nums">
                        <strong className={c.pnl >= 0 ? 'up' : 'down'}>{pct(c.pnl)}</strong>
                        <small>${money(c.equity, 2)}</small>
                      </div>
                    </button>
                    <div className="copy-bar">
                      <div className="copy-bar-fill" style={{ width: `${Math.min(100, Math.max(0, 50 + c.pnl * 2))}%` }} />
                    </div>
                    <div className="copy-foot">
                      <span>Ajratilgan: ${money(c.allocated)}</span>
                      <span className="guardian-chip" title="AI Risk Guardian chegarasi">
                        <Icon name="shield" size={12} /> {c.guardianEnabled ? `-${c.guardianStop}%` : 'off'}
                      </span>
                      <button onClick={() => onStop(c)}>To'xtatish</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* CopyFX: avval natija va nusxalar, hisob ulash formasi pastda */}
      <div className="section-head"><h3>{hasRealAccounts ? 'Yana hisob ulash' : 'MT5 hisob ulash'}</h3></div>
      <div id="mt5-account-link">
        <Mt5AccountLink formOnly />
      </div>
    </div>
  )
}
