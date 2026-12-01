import { Icon } from './Icons'
import { useT } from '../i18n'
import { money } from '../utils/format'
import type { Trader } from '../types'

interface Props {
  user?: { first_name: string; last_name?: string; username?: string; photo_url?: string } | null
  isTelegram: boolean
  balance: number
  copies: number
  traders: Trader[]
}

export function Profile({ user, isTelegram, balance, copies, traders }: Props) {
  const tr = useT()
  const totalCopiers = traders.reduce((s, t) => s + t.copiers, 0)
  const name = user ? `${user.first_name}${user.last_name ? ` ${user.last_name}` : ''}` : 'Demo foydalanuvchi'

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1>{tr('profile')}</h1>
          <p>Hisob va sozlamalar</p>
        </div>
      </header>

      <div className="profile-card">
        {user?.photo_url ? (
          <img className="avatar lg profile-photo" src={user.photo_url} alt="" />
        ) : (
          <div className="avatar lg"><span>👤</span></div>
        )}
        <div>
          <strong className="profile-name">{name}</strong>
          <small>{user?.username ? `@${user.username}` : isTelegram ? 'Telegram foydalanuvchisi' : 'Brauzer rejimi'}</small>
        </div>
        <span className="demo-pill">{tr('demo').toUpperCase()}</span>
      </div>

      <div className="stat-grid profile-stats">
        <div className="stat-cell"><small>Demo balans</small><strong>${money(balance, 2)}</strong></div>
        <div className="stat-cell"><small>Faol kopiya</small><strong>{copies}</strong></div>
        <div className="stat-cell"><small>Jami kopiyalovchi</small><strong>{money(totalCopiers)}</strong></div>
        <div className="stat-cell"><small>Rejim</small><strong>{tr('demo')}</strong></div>
      </div>

      <div className="section">
        <h3>Haqida</h3>
        <div className="about-box">
          <p>Bu ilova Telegram Mini App sifatida ishlaydi. Barcha savdolar va natijalar <strong>simulyatsiya</strong> qilingan — haqiqiy pul yoki birja API ishtirok etmaydi.</p>
          <p>Keyingi bosqichda haqiqiy birja integratsiyasi, API kalitlari va xavfsizlik choralari qo'shiladi.</p>
        </div>
      </div>

      <div className="menu-list">
        <div className="menu-row"><Icon name="shield" size={18} /><span>Xavfsizlik va maxfiylik</span><Icon name="arrow" size={15} /></div>
        <div className="menu-row"><Icon name="chart" size={18} /><span>Statistika</span><Icon name="arrow" size={15} /></div>
        <div className="menu-row"><Icon name="copy" size={18} /><span>Kopiya shartlari</span><Icon name="arrow" size={15} /></div>
      </div>

      <div className="version">CopyTrade Mini App · v0.1.0 (demo)</div>
    </div>
  )
}
