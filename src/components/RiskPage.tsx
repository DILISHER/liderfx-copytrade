import { useEffect, useState } from 'react'
import { getBackendSession, listMt5Accounts, normalizeBalance, waitForBackendSession, type Mt5Account } from '../backend'
import { RiskGuide } from './RiskGuide'
import { CopyHelp } from './CopyHelp'

// Menyu → Risk menejment: Portfeldagi panellarning o'zi, alohida sahifada.
export function RiskPage() {
  const [account, setAccount] = useState<Mt5Account | null>(null)
  const [loaded, setLoaded] = useState(!getBackendSession())

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await waitForBackendSession()
        const { accounts } = await listMt5Accounts()
        if (!cancelled) setAccount(accounts.find((a) => a.role === 'copier') ?? accounts[0] ?? null)
      } catch {
        // Hisob olinmasa kalkulyator standart balans bilan ishlaydi.
      } finally {
        if (!cancelled) setLoaded(true)
      }
    })()
    return () => { cancelled = true }
  }, [])

  if (!loaded) return <div className="screen"><div className="dash-skeleton" style={{ height: 140 }} /></div>
  return (
    <div className="screen">
      <RiskGuide
        open
        balance={account?.balance == null ? null : normalizeBalance(account.balance, account.currency)}
        cent={account ? normalizeBalance(1, account.currency) < 1 : false}
      />
      <CopyHelp />
    </div>
  )
}
