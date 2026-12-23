import type { ReactNode } from 'react'

// Uzun izohlar yopiq turadi — panel ixcham bo‘lsin.
export function RgNote({ children }: { children: ReactNode }) {
  return (
    <details className="rg-note">
      <summary><i aria-hidden="true">i</i>Izoh</summary>
      <div>{children}</div>
    </details>
  )
}
