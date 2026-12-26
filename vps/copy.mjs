// Treyder pozitsiyalarini followerda takrorlash qoidalari.
// Bu fayl MT5 ga bog'lanmaydi: faqat hisob-kitob va qaror. Shu sabab testlanadi.

export const COPY_MAGIC = 770077
export const COMMENT_PREFIX = 'LF:'

export function roundLot(volume, step = 0.01, min = 0.01, max = 5) {
  const value = Number(volume)
  if (!Number.isFinite(value) || value <= 0) return min
  const steps = Math.round(value / step)
  const rounded = steps * step
  return Math.min(max, Math.max(min, Number(rounded.toFixed(2))))
}

// Follower loti: treyder loti * (follower balansi / treyder balansi).
// Shu bilan kichik balans kichik lot oladi, proporsiya saqlanadi.
// lot rejimlari:
//  proportional - treyder loti * (follower balansi / treyder balansi)
//  fixed        - har doim bir xil lot (value)
//  percent      - treyder lotining foizi (value=50 -> yarmi, 100 -> teng)
export function copyLot(traderVolume, traderBalance, followerBalance, options = {}) {
  const { step = 0.01, min = 0.01, max = 5, fixedLot = 0, multiplier = 0, mode = 'proportional', value = 0 } = options
  const base = Number(traderVolume)
  // Env orqali berilgan eski sozlamalar ustuvor (test va favqulodda holat).
  if (fixedLot > 0) return roundLot(fixedLot, step, min, max)
  if (Number.isFinite(multiplier) && multiplier > 0) return roundLot(base * multiplier, step, min, max)
  const amount = Number(value)
  if (mode === 'fixed' && Number.isFinite(amount) && amount > 0) return roundLot(amount, step, min, max)
  if (mode === 'percent' && Number.isFinite(amount) && amount > 0) return roundLot(base * (amount / 100), step, min, max)
  const tb = Number(traderBalance)
  const fb = Number(followerBalance)
  if (!Number.isFinite(tb) || tb <= 0 || !Number.isFinite(fb) || fb <= 0) return roundLot(base, step, min, max)
  return roundLot(base * (fb / tb), step, min, max)
}

export function commentFor(traderTicket) {
  return `${COMMENT_PREFIX}${traderTicket}`
}

export function traderTicketFromComment(comment) {
  if (typeof comment !== 'string' || !comment.startsWith(COMMENT_PREFIX)) return null
  const ticket = Number(comment.slice(COMMENT_PREFIX.length))
  return Number.isFinite(ticket) && ticket > 0 ? ticket : null
}

function priceChanged(a, b) {
  return Math.abs(Number(a || 0) - Number(b || 0)) > 1e-8
}

// Treyder brokeridagi SL/TP ni follower brokerining narx shkalasiga o'giradi.
// Brokerlar bir xil bo'lsa natija deyarli aynan bir xil bo'ladi; US30 kabi
// indekslarda quote 10 barobar farq qilsa ham nisbat saqlanadi.
export function translateStop(traderLevel, traderOpen, followerOpen) {
  const level = Number(traderLevel) || 0
  if (!(level > 0)) return 0
  const to = Number(traderOpen) || 0
  const fo = Number(followerOpen) || 0
  if (!(to > 0) || !(fo > 0)) return level
  const ratio = fo / to
  // Bir xil broker/shkala (narxlar ±2%): treyder SL/TP aynan o'sha narxda qoladi.
  if (ratio >= 0.98 && ratio <= 1.02) return Number(level.toFixed(8))
  return Number((fo + (level - to) * ratio).toFixed(8))
}

// Kirish narxi chegarasi: oltinda treyder 3000 da ochsa, nusxa 3002 dan yomon ochilmaydi (~0,067%).
export const ENTRY_TOLERANCE = 2 / 3000
// Kriptoda brokerlar narxi tabiiy ravishda ko'proq farq qiladi (BTC da 25-60 USD): chegara 0,2%.
export const CRYPTO_ENTRY_TOLERANCE = 0.002
const CRYPTO_SYMBOL = /^(BTC|ETH|LTC|XRP|BCH|SOL|BNB|DOGE|ADA|DOT)/i
// Narx yomon bo'lsa shuncha kutiladi; narx treyder narxiga qaytsa ochiladi.
export const ENTRY_WAIT_MS = 60000
// O'zimizning buyruqdan keyin SL/TP o'zgarishi shu vaqt ichida "qo'lda" deb hisoblanmaydi.
export const STOP_SETTLE_MS = 2000

// Nusxa ochiladigan eng yomon narx. Kutish paytida chegara — treyder narxining o'zi.
export function entryLimit(side, traderPrice, waiting = false, symbol = '') {
  const price = Number(traderPrice) || 0
  if (!(price > 0)) return 0
  const slack = waiting ? 0 : price * (CRYPTO_SYMBOL.test(symbol) ? CRYPTO_ENTRY_TOLERANCE : ENTRY_TOLERANCE)
  return Number((side === 'buy' ? price + slack : price - slack).toFixed(8))
}

export function newStopState(traderSl, traderTp) {
  return { traderSl: Number(traderSl) || 0, traderTp: Number(traderTp) || 0, sl: null, tp: null, until: 0, manualSl: false, manualTp: false }
}

// Nusxaning SL/TP si faqat TREYDER o'zgartirganda o'zgartiriladi. Foydalanuvchi o'zi
// o'zgartirsa, o'sha maydon uniki bo'lib qoladi (agent qaytarmaydi).
export function followStops(prev, trader, copy, now = Date.now()) {
  const state = prev ? { ...prev } : newStopState(trader.sl, trader.tp)
  const sl = Number(copy.sl) || 0
  const tp = Number(copy.tp) || 0
  if (state.sl === null) {
    // Nusxa birinchi marta ko'rindi: hozirgi qiymatlar boshlang'ich nuqta.
    state.sl = sl
    state.tp = tp
    state.until = prev ? now + STOP_SETTLE_MS : 0
  } else if (now < state.until) {
    state.sl = sl
    state.tp = tp
  } else {
    if (priceChanged(sl, state.sl)) { state.manualSl = true; state.sl = sl }
    if (priceChanged(tp, state.tp)) { state.manualTp = true; state.tp = tp }
  }
  const traderSl = Number(trader.sl) || 0
  const traderTp = Number(trader.tp) || 0
  if (state.manualSl) state.traderSl = traderSl
  if (state.manualTp) state.traderTp = traderTp
  // Foydalanuvchining SL/TP si treydernikidan farqlimi (yoki olib tashlanganmi)?
  // Farqli bo'lsa, treyder bitimni yopganda bu nusxa yopilmaydi.
  const differs = (mine, level) => {
    const want = translateStop(level, trader.price_open, copy.price_open)
    return Math.abs(mine - want) > Math.max(Math.abs(want), 1) * 5e-6
  }
  state.detached = (state.manualSl && differs(sl, traderSl)) || (state.manualTp && differs(tp, traderTp))
  const slMoved = priceChanged(traderSl, state.traderSl)
  const tpMoved = priceChanged(traderTp, state.traderTp)
  if (!slMoved && !tpMoved) return { state, modify: null }
  const wantSl = slMoved ? translateStop(traderSl, trader.price_open, copy.price_open) : sl
  const wantTp = tpMoved ? translateStop(traderTp, trader.price_open, copy.price_open) : tp
  if (!priceChanged(wantSl, sl) && !priceChanged(wantTp, tp)) {
    state.traderSl = traderSl
    state.traderTp = traderTp
    return { state, modify: null }
  }
  return { state, modify: { sl: wantSl, tp: wantTp, traderSl, traderTp } }
}

// planFollower: bitta follower uchun BARCHA kuzatilayotgan treyderlar bo'yicha amallar.
// Har treyder alohida solishtirilsa, A treyder tekshiruvida B dan nusxalangan bitim
// "ortiqcha" ko'rinib yopilardi (ochib-yopish aylanasi). Shu sabab yopish qarori umumiy.
//  traders  - [{ id, ready, positions, balance }] follower kuzatadigan treyderlar (tayyor emaslari ham)
//  ownerOf  - Map(treyder ticket -> treyder id), chaqiruvlar orasida saqlanadi
//  weights  - basket ulushi { treyderId: foiz }; bo'sh bo'lsa hammasi to'liq (100%)
export function planFollower(traders, followerPositions, ctx = {}) {
  const ownerOf = ctx.ownerOf || new Map()
  const ready = traders.filter((t) => t.ready)
  const open = new Set()
  for (const trader of ready) {
    for (const position of trader.positions || []) {
      if (Number(position.magic) === COPY_MAGIC) continue
      open.add(Number(position.ticket))
      ownerOf.set(Number(position.ticket), trader.id)
    }
  }
  const allReady = ready.length === traders.length
  // Egasi noma'lum yoki egasi vaqtincha javob bermayotgan nusxaga tegilmaydi.
  const canClose = (ticket) => {
    if (open.has(ticket)) return false
    const owner = traders.find((t) => t.id === ownerOf.get(ticket))
    return owner ? Boolean(owner.ready) : allReady
  }
  const actions = []
  for (const trader of ready) {
    const weight = Number(ctx.weights?.[trader.id])
    const share = weight > 0 && weight <= 100 ? weight / 100 : 1
    for (const action of planActions(trader.positions, followerPositions, {
      traderBalance: trader.balance,
      followerBalance: ctx.followerBalance * share,
      lot: ctx.lot,
      blockedTickets: ctx.blockedTickets,
      stops: ctx.stops,
      now: ctx.now,
    })) {
      if (action.type !== 'close') actions.push(action)
    }
  }
  for (const position of followerPositions || []) {
    const ticket = traderTicketFromComment(position.comment)
    if (!ticket || !canClose(ticket)) continue
    // SL/TP ni o'zi o'zgartirgan nusxa treyder yopganda ochiq qoladi (obunadan chiqilsa - yopiladi).
    const owner = ownerOf.get(ticket)
    if (ctx.stops?.get(ticket)?.detached && (owner === undefined || traders.some((t) => t.id === owner))) {
      actions.push({ type: 'detached', traderTicket: ticket, followerTicket: Number(position.ticket), symbol: position.symbol, side: Number(position.type) === 1 ? 'sell' : 'buy' })
      continue
    }
    actions.push({ type: 'close', traderTicket: ticket, followerTicket: Number(position.ticket), symbol: position.symbol, volume: Number(position.volume) })
  }
  return actions
}

// Buyruq qaysi bitimlarga tegishli. Treyder: faqat o'z bitimlari, follower: faqat nusxa (LF:) bitimlar.
// close_one — faqat ko'rsatilgan bitta ticket.
export function commandTargets(positions, command) {
  const all = Array.isArray(positions) ? positions : []
  const isCopy = (pos) => Number(pos.magic) === COPY_MAGIC || String(pos.comment || '').startsWith(COMMENT_PREFIX)
  const mine = command.role === 'copier' ? all.filter(isCopy) : all.filter((pos) => !isCopy(pos))
  return command.type === 'close_one' ? mine.filter((pos) => Number(pos.ticket) === Number(command.ticket)) : mine
}

// planActions: sof funksiya.
// traderPositions  - treyder terminalidagi ochiq pozitsiyalar
// followerPositions - follower terminalidagi ochiq pozitsiyalar
// ctx: { traderBalance, followerBalance, lot: {step,min,max,fixedLot,multiplier}, allowLive }
export function planActions(traderPositions, followerPositions, ctx = {}) {
  const actions = []
  const trader = Array.isArray(traderPositions) ? traderPositions : []
  const follower = Array.isArray(followerPositions) ? followerPositions : []

  const followerByTicket = new Map()
  for (const position of follower) {
    const ticket = traderTicketFromComment(position.comment)
    if (ticket) followerByTicket.set(ticket, position)
  }

  const traderTickets = new Set()
  for (const position of trader) {
    // O'zimiz ochgan nusxalarni qayta ko'chirmaymiz (aylanma bo'lmasin).
    if (Number(position.magic) === COPY_MAGIC) continue
    const ticket = Number(position.ticket)
    if (!Number.isFinite(ticket)) continue
    traderTickets.add(ticket)

    const existing = followerByTicket.get(ticket)
    if (!existing) {
      if (ctx.blockedTickets?.has?.(ticket)) continue
      actions.push({
        type: 'open',
        traderTicket: ticket,
        symbol: position.symbol,
        side: Number(position.type) === 0 ? 'buy' : 'sell',
        volume: copyLot(position.volume, ctx.traderBalance, ctx.followerBalance, ctx.lot || {}),
        traderVolume: Number(position.volume),
        price: Number(position.price_open) || 0,
        sl: Number(position.sl) || 0,
        tp: Number(position.tp) || 0,
        comment: commentFor(ticket),
      })
      continue
    }

    // stops berilgan (agent): faqat treyder o'zgartirganda modify; qo'lda o'zgartirilganga tegilmaydi.
    if (ctx.stops) {
      const { state, modify } = followStops(ctx.stops.get(ticket), position, existing, ctx.now)
      ctx.stops.set(ticket, state)
      if (modify) actions.push({ type: 'modify', traderTicket: ticket, followerTicket: Number(existing.ticket), symbol: existing.symbol, ...modify })
      continue
    }

    const targetSl = translateStop(position.sl, position.price_open, existing.price_open)
    const targetTp = translateStop(position.tp, position.price_open, existing.price_open)
    if (priceChanged(existing.sl, targetSl) || priceChanged(existing.tp, targetTp)) {
      actions.push({
        type: 'modify',
        traderTicket: ticket,
        followerTicket: Number(existing.ticket),
        symbol: existing.symbol,
        sl: targetSl,
        tp: targetTp,
      })
    }
  }

  for (const position of follower) {
    const ticket = traderTicketFromComment(position.comment)
    if (!ticket) continue
    if (!traderTickets.has(ticket)) {
      actions.push({
        type: 'close',
        traderTicket: ticket,
        followerTicket: Number(position.ticket),
        symbol: position.symbol,
        volume: Number(position.volume),
      })
    }
  }

  return actions
}

const CURRENCY_RATES = { USD: 1, EUR: 1.08, GBP: 1.27, CHF: 1.13, AUD: 0.66, CAD: 0.74, NZD: 0.61, JPY: 0.0066 }

// Balansni USD ekvivalentiga keltirish koeffitsienti. Cent hisoblar (USC/EUC/GBPC) 100 ga bo'linadi.
export function currencyFactor(currency) {
  const c = String(currency || '').toUpperCase().trim()
  if (!c) return 1
  if (c === 'USC' || c.endsWith('CENT') || c.endsWith('CENTS')) return 0.01
  if (c === 'EUC') return 0.0108
  if (c === 'GBPC') return 0.0127
  if (Object.prototype.hasOwnProperty.call(CURRENCY_RATES, c)) return CURRENCY_RATES[c]
  return 1
}

export function normalizeBalance(balance, currency) {
  const b = Number(balance)
  return Number.isFinite(b) ? b * currencyFactor(currency) : NaN
}

// Follower qaysi treyderlarni kuzatishi: ro'yxat bo'sh bo'lsa — hammasini.
export function followsTrader(copierAccount, traderAccountId) {
  const list = copierAccount?.followTraderIds
  return !Array.isArray(list) || list.length === 0 || list.includes(traderAccountId)
}
