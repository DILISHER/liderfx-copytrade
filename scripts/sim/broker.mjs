// Soxta broker: narxlar, hisoblar, pozitsiyalar, SL/TP ishlashi.
import http from 'node:http'

const CONTRACT = { EURUSD: 100000, GBPUSD: 100000, XAUUSD: 100 }

export function createBroker() {
  const prices = { EURUSD: 1.1000, GBPUSD: 1.3000, XAUUSD: 3000 }
  const accounts = new Map()
  const log = [] // har bir ochilish/yopilish
  let ticket = 1000

  const profitOf = (p, price, acc) => +((price - p.price_open) * (p.type === 0 ? 1 : -1) * p.volume * CONTRACT[p.symbol] * (acc.currency === 'USC' ? 1 : 1)).toFixed(2)

  function open(login, { symbol, side, volume, sl = 0, tp = 0, comment = '', magic = 0 }) {
    const acc = accounts.get(String(login))
    const pos = { ticket: ++ticket, symbol, type: side === 'buy' ? 0 : 1, volume, price_open: prices[symbol], sl, tp, comment, magic, time: Math.floor(Date.now() / 1000), contract: CONTRACT[symbol] }
    acc.positions.push(pos)
    log.push({ at: Date.now(), login: acc.login, action: 'open', ticket: pos.ticket, symbol, side, volume, comment })
    return pos
  }

  function close(login, t, reason = '') {
    const acc = accounts.get(String(login))
    const i = acc.positions.findIndex((p) => p.ticket === Number(t))
    if (i < 0) return false
    const [p] = acc.positions.splice(i, 1)
    const price = reason === '[tp]' ? p.tp : reason === '[sl]' ? p.sl : prices[p.symbol]
    // Cent hisobda 1 lot 100 marta kichik, P/L esa cent birligida ko'rsatiladi — raqam bir xil chiqadi.
    const profit = profitOf(p, price, acc)
    acc.balance = +(acc.balance + profit).toFixed(2)
    acc.closed.push({ ticket: p.ticket, symbol: p.symbol, type: p.type, volume: p.volume, openPrice: p.price_open, closePrice: price, profit, closeTime: Math.floor(Date.now() / 1000), sl: p.sl, tp: p.tp, openTime: p.time, contract: p.contract, reason })
    log.push({ at: Date.now(), login: acc.login, action: 'close', ticket: p.ticket, symbol: p.symbol, volume: p.volume, comment: p.comment, profit, reason })
    return true
  }

  function setPrice(symbol, price) {
    prices[symbol] = price
    for (const acc of accounts.values()) {
      for (const p of [...acc.positions]) {
        if (p.symbol !== symbol) continue
        const buy = p.type === 0
        if (p.tp > 0 && (buy ? price >= p.tp : price <= p.tp)) close(acc.login, p.ticket, '[tp]')
        else if (p.sl > 0 && (buy ? price <= p.sl : price >= p.sl)) close(acc.login, p.ticket, '[sl]')
      }
    }
  }

  const view = (acc) => {
    const positions = acc.positions.map((p) => ({ ...p, price_current: prices[p.symbol], profit: profitOf(p, prices[p.symbol], acc) }))
    const equity = +(acc.balance + positions.reduce((s, p) => s + p.profit, 0)).toFixed(2)
    return { positions, balance: acc.balance, equity, margin: 0, free_margin: equity, margin_level: 0 }
  }

  const server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      const url = new URL(req.url, 'http://x')
      const acc = accounts.get(url.searchParams.get('login'))
      let out = {}
      if (!acc) out = { ok: false }
      else if (url.pathname === '/account') out = { login: acc.login, balance: acc.balance, currency: acc.currency, trade_allowed: true }
      else if (url.pathname === '/stream') { out = { ...view(acc), closed: acc.closed, candles: {} }; acc.closed = [] }
      else if (url.pathname === '/command') {
        const c = JSON.parse(raw)
        if (c.cmd === 'open') { const p = open(acc.login, { ...c, magic: 770077 }); out = { ok: true, ticket: p.ticket, volume: p.volume, requested_volume: c.volume, symbol: p.symbol } }
        else if (c.cmd === 'close') out = { ok: close(acc.login, c.ticket) }
        else if (c.cmd === 'close_many') out = { ok: true, results: c.tickets.map((t) => ({ ticket: t, ok: close(acc.login, t) })) }
        else if (c.cmd === 'modify') { const p = acc.positions.find((x) => x.ticket === Number(c.ticket)); if (p) { p.sl = c.sl; p.tp = c.tp } out = { ok: Boolean(p) } }
      }
      res.end(JSON.stringify(out))
    })
  })

  return {
    server, prices, accounts, log, open, close, setPrice, view,
    add: (login, balance, currency = 'USD') => accounts.set(String(login), { login: String(login), balance, currency, positions: [], closed: [] }),
  }
}
