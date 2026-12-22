import { compact } from '../utils/format'
import type { TraderSocial } from '../types'

const NETWORKS = {
  instagram: { tag: 'Ig', name: 'Instagram', color: '#e1306c', base: 'https://instagram.com/' },
  telegram: { tag: 'Tg', name: 'Telegram', color: '#2aa1da', base: 'https://t.me/' },
  youtube: { tag: 'Yt', name: 'YouTube', color: '#ff3b30', base: 'https://youtube.com/@' },
}

function open(url: string) {
  const app = (window as unknown as { Telegram?: { WebApp?: { initData?: string; openLink?: (u: string) => void; openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp
  const inside = app?.initData ? (url.startsWith('https://t.me/') ? app.openTelegramLink : app.openLink) : undefined
  if (inside) inside.call(app, url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}

export function openSocial(network: keyof typeof NETWORKS, handle: string) {
  // To'liq havola yozilgan bo'lsa ham faqat foydalanuvchi nomi olinadi.
  const name = handle.trim().replace(/\/+$/, '').split('/').pop()!.replace(/^@/, '')
  open(NETWORKS[network].base + encodeURIComponent(name))
}
export const SOCIAL_NETWORKS = NETWORKS

export function TraderSocials({ socials }: { socials?: TraderSocial[] }) {
  return (
    <div className="socials">
      <h3>IJTIMOIY TARMOQLAR</h3>
      {socials?.length ? (
        <div className="social-row">
          {socials.map((s) => {
            const n = NETWORKS[s.network]
            return (
              <button type="button" key={s.network} aria-label={`${n.name}ni ochish`} onClick={() => open(n.base + encodeURIComponent(s.handle.replace(/^@/, '')))}>
                <i style={{ background: n.color }}>{n.tag}</i>
                <b>{s.followers != null ? compact(s.followers) : n.name}</b>
              </button>
            )
          })}
          {socials.every((s) => s.verified) && <span>✓ tasdiqlangan</span>}
        </div>
      ) : <p>Hali qo‘shilmagan.</p>}
    </div>
  )
}
