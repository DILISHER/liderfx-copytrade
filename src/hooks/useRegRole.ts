import { useEffect, useState } from 'react'
import { backendGetState, getBackendSession, waitForBackendSession } from '../backend'

// Ro'yxatdan o'tishda tanlangan rol ('trader' | 'copy_trader').
export function useRegRole(refreshKey: unknown = null) {
  const [role, setRole] = useState(() => localStorage.getItem('ct_user_role_v1'))
  useEffect(() => {
    void (async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (!getBackendSession()) return
      const reg = await backendGetState(getBackendSession(), 'ct_registration_v1').catch(() => null) as { role?: string } | null
      if (reg?.role) setRole(reg.role)
    })()
  }, [refreshKey])
  return role
}
