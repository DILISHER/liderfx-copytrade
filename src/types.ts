// Faqat MT5 Forex. Kripto birjalar keyinroq alohida qo'shiladi.
export type Exchange = 'forex'
export type RiskLevel = 'low' | 'medium' | 'high'
export type TraderRole = 'copy_trader' | 'trader'

export interface BrokerConnection {
  id: string
  brokerName: string
  brokerType: 'mt5' | 'forex' | 'prop'
  accountLogin: string
  server: string
  accountType: 'demo' | 'live' | 'prop'
  currency: string
  leverage: string
  balance?: number
  equity?: number
  readOnly: boolean
  connected: boolean
  verificationStatus: 'unverified' | 'pending' | 'verified'
  connectionMode: 'manual' | 'mt5-webrequest' | 'own-bridge'
  lastSync?: string
  notes?: string
}

export interface Position {
  id: string
  symbol: string
  side: 'long' | 'short'
  entry: number
  current: number
  pnl: number
  leverage: number
  size: number
  openedAt: string
}

export interface Trade {
  id: string
  symbol: string
  side: 'long' | 'short'
  pnl: number
  closedAt: string
}

export interface TraderSocial {
  network: 'telegram' | 'instagram' | 'youtube'
  handle: string
  followers?: number
  verified?: boolean
}

export interface Trader {
  id: string
  name: string
  handle: string
  avatar: string
  color: string
  exchange: Exchange
  verified: boolean
  followers: number
  copiers: number
  roi30d: number
  roiAllTime: number
  winRate: number
  maxDrawdown: number
  risk: RiskLevel
  tradesCount: number
  aum: number
  minCopy: number
  fee: number
  bio: string
  specialties: string[]
  role?: TraderRole
  age?: number
  tradingSince?: number
  propCompanies?: string[]
  signalType?: string
  traderLevel?: string
  brokerAccounts?: BrokerConnection[]
  socials?: TraderSocial[]
  avgHoldHours?: number
  slPct?: number
  equity: number[]
  positions: Position[]
  trades: Trade[]
}

export interface Copy {
  id: string
  traderId: string
  allocated: number
  equity: number
  pnl: number
  startedAt: string
  basketId?: string
  basketName?: string
  squadId?: string
  guardianEnabled?: boolean
  guardianStop?: number
  guardianTriggered?: boolean
}

export interface Basket {
  id: string
  name: string
  emoji: string
  color: string
  description: string
  members: { traderId: string; weight: number }[]
}

export interface Squad {
  id: string
  name: string
  emoji: string
  color: string
  traderId: string
  target: number
  pooled: number
  members: number
  maxMembers: number
  description: string
}

export interface SquadJoin {
  id: string
  squadId: string
  amount: number
}

export type NotificationType = 'trade' | 'copy' | 'risk' | 'system'

export interface AppNotification {
  id: string
  title: string
  body: string
  time: string
  type: NotificationType
  read: boolean
}

export interface NotificationSettings {
  trades: boolean
  copy: boolean
  risk: boolean
  digest: boolean
  /** false — barcha bildirishnomalar (ilova va bot) o'chirilgan. */
  enabled?: boolean
}

export type Tab = 'connect' | 'dashboard' | 'market' | 'portfolio' | 'leaderboard' | 'notifications' | 'profile' | 'security' | 'language' | 'devices' | 'following' | 'channels' | 'payments' | 'mypage' | 'register' | 'results' | 'journal' | 'analytics' | 'calendar' | 'markets' | 'terminal' | 'signals' | 'bots' | 'groups' | 'subscription' | 'billing' | 'support' | 'risk' | 'guide' | 'wins'
