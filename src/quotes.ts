// Ticker uchun haqiqiy bozor narxlari (faqat ko'rsatish uchun; savdoda ishlatilmaydi).
// Valyuta va metall: biquote.io; kripto: Binance ochiq ma'lumoti; oltin/kumush zaxirasi: gold-api.com.

export interface Quote { symbol: string; price: number; up: boolean | null }

const PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD', 'XAUUSD', 'XAGUSD', 'XPTUSD']
const CRYPTO = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT']

const slash = (s: string) => `${s.slice(0, 3)}/${s.slice(3)}`

const json = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

async function pair(symbol: string): Promise<Quote> {
  try {
    const d = await json(`https://biquote.io/api/${symbol}`)
    const price = Number(d.mid)
    // Bozor ochiq turib narx eskirgan bo'lsa ko'rsatilmaydi.
    if (!(price > 0) || (d.stale && d.marketState === 'open')) throw new Error('eski narx')
    const change = Number(d.dayDiffPercent)
    return { symbol: slash(symbol), price, up: Number.isFinite(change) ? change >= 0 : null }
  } catch (err) {
    if (symbol !== 'XAUUSD' && symbol !== 'XAGUSD') throw err
    const d = await json(`https://api.gold-api.com/price/${symbol.slice(0, 3)}`)
    const price = Number(d.price)
    if (!(price > 0)) throw err
    return { symbol: slash(symbol), price, up: null }
  }
}

async function crypto(): Promise<Quote[]> {
  const list = encodeURIComponent(JSON.stringify(CRYPTO))
  const rows = await json(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${list}`) as Array<{ symbol: string; lastPrice: string; priceChangePercent: string }>
  return CRYPTO.flatMap((s) => {
    const row = rows.find((r) => r.symbol === s)
    return row && Number(row.lastPrice) > 0
      ? [{ symbol: `${s.slice(0, -4)}/USDT`, price: Number(row.lastPrice), up: Number(row.priceChangePercent) >= 0 }]
      : []
  })
}

export async function loadQuotes(): Promise<Quote[]> {
  const [pairs, coins] = await Promise.all([
    Promise.allSettled(PAIRS.map(pair)),
    crypto().catch(() => [] as Quote[]),
  ])
  return [...pairs.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])), ...coins]
}
