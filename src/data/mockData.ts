import type { Basket, Exchange, RiskLevel, Squad, Trader } from '../types'

export const EXCHANGES: { id: Exchange; label: string; color: string }[] = [
  { id: 'binance', label: 'Binance', color: '#f0b90b' },
  { id: 'bybit', label: 'Bybit', color: '#f7a600' },
  { id: 'okx', label: 'OKX', color: '#7c8cff' },
  { id: 'forex', label: 'Forex', color: '#34c759' },
]

export const RISK_LABELS: Record<RiskLevel, string> = {
  low: 'Past xavf',
  medium: "O'rtacha",
  high: 'Yuqori xavf',
}

// Deterministic small price series so the UI is stable between renders.
function curve(seed: number, end: number, points = 30): number[] {
  const out: number[] = []
  let v = 100
  for (let i = 0; i < points; i++) {
    const wave = Math.sin((i + seed) * 0.7) * 1.4 + Math.cos((i + seed) * 0.31) * 0.9
    v += wave + ((seed % 5) - 2) * 0.12
    out.push(v)
  }
  // `end` — treyder boshlanishidan keyingi foiz. +24 => 124ga oshgan grafik.
  const target = 100 + end
  const delta = target - out[out.length - 1]
  return out.map((n, i) => +(n + (delta * (i + 1)) / points).toFixed(2))
}

const tradersRaw: Omit<Trader, 'equity'>[] = [
  {
    id: 'tm',
    name: 'Maxmudov Temur',
    handle: '@maxmudovtemur',
    avatar: '🏆',
    color: '#4a9eff',
    exchange: 'binance',
    verified: true,
    followers: 0,
    copiers: 0,
    roi30d: 0,
    roiAllTime: 0,
    winRate: 0,
    maxDrawdown: 0,
    risk: 'medium',
    tradesCount: 0,
    aum: 0,
    minCopy: 25,
    fee: 0,
    bio: '26 yosh. 2023-yildan beri tradingda faoliyat yuritadi. Mahoratli treder; bir nechta prop kompaniyalar bilan ishlagan. Signal va copy strategiyalari shaffof ko\'rsatiladi.',
    specialties: ['Prop trading', 'Signal', 'Risk management'],
    role: 'trader',
    age: 26,
    tradingSince: 2023,
    propCompanies: ['Bir nechta prop kompaniyalar'],
    signalType: 'Mahoratli treder signali',
    traderLevel: 'Mahoratli treder',
    positions: [],
    trades: [],
  },
  {
    id: 'ta',
    name: 'Erkaqoziyev Asrorjon',
    handle: '@erkaqoziyevasrorjon',
    avatar: '💎',
    color: '#a76bff',
    exchange: 'binance',
    verified: true,
    followers: 0,
    copiers: 0,
    roi30d: 0,
    roiAllTime: 0,
    winRate: 0,
    maxDrawdown: 0,
    risk: 'medium',
    tradesCount: 0,
    aum: 0,
    minCopy: 25,
    fee: 0,
    bio: '21 yosh. 2022-yildan beri tradingda faoliyat yuritadi. Bir nechta prop kompaniyalar bilan ishlagan; muvaffaqiyatli treder. Tarix, winrate va risk ma\'lumotlari shaffof.',
    specialties: ['Prop trading', 'Signal', 'Performance'],
    role: 'trader',
    age: 21,
    tradingSince: 2022,
    propCompanies: ['Bir nechta prop kompaniyalar'],
    signalType: 'Muvaffaqiyatli treder signali',
    traderLevel: 'Muvaffaqiyatli treder',
    positions: [],
    trades: [],
  },
]

export const TRADERS: Trader[] = tradersRaw.map((t, i) => ({
  ...t,
  equity: curve(i + 1, t.roi30d),
}))

export const BASKETS: Basket[] = [
  {
    id: 'b1',
    name: 'Prop Traders Mix',
    emoji: '🏆',
    color: '#4a9eff',
    description: 'Maxmudov Temur + Erkaqoziyev Asrorjon · signal portfolio.',
    members: [
      { traderId: 'tm', weight: 50 },
      { traderId: 'ta', weight: 50 },
    ],
  },
]

export const SQUADS: Squad[] = [
  {
    id: 's1',
    name: 'Prop Squad',
    emoji: '🛡️',
    color: '#2ecc8f',
    traderId: 'tm',
    target: 5000,
    pooled: 0,
    members: 0,
    maxMembers: 50,
    description: 'Maxmudov Temur signali bilan squad copy.',
  },
]
