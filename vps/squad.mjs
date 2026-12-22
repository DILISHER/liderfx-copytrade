// Squad qoidalari (sof hisob-kitob). Pul HECH QACHON bir joyga yig'ilmaydi:
// har a'zo o'z MT5 hisobida savdo qiladi, foyda va zarar o'ziniki. Treyderga
// faqat a'zoning yangi foydasidan ulush hisoblanadi (high-water mark).
// Hozircha serverga ulanmagan: ilovadagi Squad ekrani namuna.

const round = (v) => Math.round((v + Number.EPSILON) * 100) / 100

export function createSquad({ traderId, maxMembers = 50, minBalance = 100, feePct = 20 }) {
  if (!traderId) throw new Error('Treyder tanlanmagan')
  if (!(maxMembers >= 1) || !(minBalance >= 0) || !(feePct >= 0 && feePct <= 50)) throw new Error('Squad sozlamasi yaroqsiz')
  return { traderId, maxMembers, minBalance, feePct, members: [], history: [] }
}

export function joinSquad(squad, { userId, balance, at = Date.now() }) {
  if (squad.members.some((m) => m.userId === userId)) throw new Error('Allaqachon a’zo')
  if (squad.members.length >= squad.maxMembers) throw new Error('Squad to‘lgan')
  if (!(balance >= squad.minBalance)) throw new Error(`Eng kam balans $${squad.minBalance}`)
  return {
    ...squad,
    members: [...squad.members, { userId, balance, pnl: 0, peak: 0, fees: 0 }],
    history: [...squad.history, { at, type: 'join', userId, amount: balance }],
  }
}

// Davr yakuni: a'zolarning davr natijasi { userId: pnl }. Haq faqat eski cho'qqidan oshgan qismdan.
export function settlePeriod(squad, results, at = Date.now()) {
  const history = [...squad.history]
  const members = squad.members.map((m) => {
    const period = Number(results[m.userId]) || 0
    const pnl = round(m.pnl + period)
    const fee = round(Math.max(0, pnl - m.peak) * (squad.feePct / 100))
    history.push({ at, type: 'settle', userId: m.userId, amount: period, fee })
    return { ...m, pnl, peak: Math.max(m.peak, pnl), fees: round(m.fees + fee), balance: round(m.balance + period - fee) }
  })
  return { ...squad, members, history }
}

export function leaveSquad(squad, userId, at = Date.now()) {
  const member = squad.members.find((m) => m.userId === userId)
  if (!member) throw new Error('A’zo topilmadi')
  return {
    squad: {
      ...squad,
      members: squad.members.filter((m) => m.userId !== userId),
      history: [...squad.history, { at, type: 'leave', userId, amount: member.balance }],
    },
    member,
  }
}

export function squadTotals(squad) {
  const sum = (key) => round(squad.members.reduce((s, m) => s + m[key], 0))
  return { members: squad.members.length, balance: sum('balance'), pnl: sum('pnl'), fees: sum('fees') }
}
