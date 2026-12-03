import { useState } from 'react'
import { Icon } from './Icons'
import { BrokerSection } from './BrokerSection'
import { useT } from '../i18n'
import type { TraderRole } from '../types'

interface RegistrationData {
  role: TraderRole
  firstName: string
  lastName: string
  email: string
  photoUrl: string
  age: number | ''
  propCompanies: string
  externalAccounts: { telegram: string; instagram: string; youtube: string }
  exchangeAccounts: string
  kycVerified: boolean
  twoFactorPlanned: boolean
}

export function Registration({ onDone }: { onDone: () => void }) {
  const tr = useT()
  const [form, setForm] = useState<RegistrationData>({
    role: 'copy_trader', firstName: '', lastName: '', email: '', photoUrl: '', age: '',
    propCompanies: '', externalAccounts: { telegram: '', instagram: '', youtube: '' },
    exchangeAccounts: '', kycVerified: false, twoFactorPlanned: false,
  })

  const save = () => {
    localStorage.setItem('ct_registration_v1', JSON.stringify(form))
    localStorage.setItem('ct_user_role_v1', form.role)
    onDone()
  }

  return (
    <div className="screen settings-screen">
      <header className="page-head"><div><h1>Royxatdan o'tish</h1><p>Avval rolingizni tanlang</p></div></header>

      <section className="settings-card">
        <h3>Siz kimsiz?</h3>
        <div className="role-grid">
          <button className={form.role === 'copy_trader' ? 'role-card active' : 'role-card'} onClick={() => setForm({ ...form, role: 'copy_trader' })}>
            <Icon name="user" size={20} /><strong>Oddiy copy-trader</strong><small>Boshqa treyderlarni kopiyalaydi, o'z signali sotmaydi</small>
          </button>
          <button className={form.role === 'trader' ? 'role-card active' : 'role-card'} onClick={() => setForm({ ...form, role: 'trader' })}>
            <Icon name="trophy" size={20} /><strong>Treyder</strong><small>O'z signalini sotadi va kopiyalanadi</small>
          </button>
        </div>
        <p className="settings-note">Rol keyin `Basic information`da belgilanadi. Treyder roli ko'rsatkichlar + account/KYC + risk bilan tekshiriladi; **real backend rol tekshiruvi keyin**.</p>
      </section>

      <section className="settings-card">
        <h3>{tr('basicInformation')}</h3>
        <div className="settings-grid">
          <label>Ism<input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></label>
          <label>Familiya<input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></label>
          <label>Email<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Yosh<input type="number" min={1} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value ? Number(e.target.value) : '' })} /></label>
          <label>Avatar URL<input value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} /></label>
        </div>
      </section>

      {form.role === 'trader' && (
        <section className="settings-card">
          <h3>Treyder uchun alohida ro'yxatdan o'tish</h3>
          <div className="settings-grid">
            <label>Trading boshlangan yil<input type="number" placeholder="2023" /></label>
            <label>Prop kompaniyalar<input value={form.propCompanies} onChange={(e) => setForm({ ...form, propCompanies: e.target.value })} placeholder="Kompaniya nomlari" /></label>
            <label>Umumiy ko'rsatkichlar<input placeholder="ROI, winrate, drawdown" /></label>
            <label>Risk<input placeholder="Past / O'rtacha / Yuqori" /></label>
            <label>Signal turi<input placeholder="Scalping, swing, prop signal" /></label>
            <label>Performance fee %<input type="number" min={0} /></label>
          </div>
        </section>
      )}

      <section className="settings-card">
        <h3>{tr('externalAccounts')}</h3>
        <div className="external-grid">
          <label>Telegram<input value={form.externalAccounts.telegram} onChange={(e) => setForm({ ...form, externalAccounts: { ...form.externalAccounts, telegram: e.target.value } })} /></label>
          <label>Instagram<input value={form.externalAccounts.instagram} onChange={(e) => setForm({ ...form, externalAccounts: { ...form.externalAccounts, instagram: e.target.value } })} /></label>
          <label>YouTube<input value={form.externalAccounts.youtube} onChange={(e) => setForm({ ...form, externalAccounts: { ...form.externalAccounts, youtube: e.target.value } })} /></label>
        </div>
        <h3>{tr('accountSecurity')}</h3>
        <div className="external-grid">
          <label>Birja accountlari<input value={form.exchangeAccounts} onChange={(e) => setForm({ ...form, exchangeAccounts: e.target.value })} placeholder="Binance/Bybit/OKX/MT5" /></label>
          <label>Prop accountlar<input placeholder="Prop company accountlari" /></label>
          <label>Broker accountlar<input placeholder="Forex broker" /></label>
          <label>KYC<button type="button" className="btn-outline" onClick={() => setForm({ ...form, kycVerified: !form.kycVerified })}>{form.kycVerified ? 'KYC tayyor' : 'KYC ulash'}</button></label>
          <label>{tr('googleAuthenticator')}<button type="button" className="btn-outline" onClick={() => setForm({ ...form, twoFactorPlanned: !form.twoFactorPlanned })}>{form.twoFactorPlanned ? '2FA' : '2FA ulash'}</button></label>
        </div>
      </section>

      <BrokerSection title="Broker ulash" storageKey={form.role === 'trader' ? 'ct_broker_trader_v1' : 'ct_broker_user_v1'} role={form.role} />

      <button className="btn" onClick={save}><Icon name="check" size={16} /> Saqlash va davom etish</button>
    </div>
  )
}
