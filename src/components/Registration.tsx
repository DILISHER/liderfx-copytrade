import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icons'
import { useT } from '../i18n'
import { TraderTip } from './TraderTip'
import { PropProofs } from './PropProofs'
import { backendGetState, backendPutState, getBackendSession, waitForBackendSession } from '../backend'
import type { TraderRole } from '../types'

interface RegistrationData {
  role: TraderRole
  firstName: string
  lastName: string
  email: string
  photoUrl: string
  age: number | ''
  tradingSince: string
  propCompanies: string
  results: string
  risk: string
  signalType: string
  fee: string
  externalAccounts: { telegram: string; instagram: string; youtube: string }
}

const EMPTY: RegistrationData = {
  role: 'copy_trader', firstName: '', lastName: '', email: '', photoUrl: '', age: '',
  tradingSince: '', propCompanies: '', results: '', risk: '', signalType: '', fee: '',
  externalAccounts: { telegram: '', instagram: '', youtube: '' },
}

const loadSaved = (): RegistrationData => {
  try {
    const raw = localStorage.getItem('ct_registration_v1')
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY
  } catch {
    return EMPTY
  }
}

const nameError = (value: string, label: string) => {
  const v = value.trim()
  if (!v) return `${label} kiritilishi shart`
  if (!/^[\p{L}\s'‘’ʻʼ`-]+$/u.test(v)) return `${label} faqat harflardan iborat bo‘lsin`
  if ((v.match(/\p{L}/gu) ?? []).length < 3) return `${label} kamida 3 ta harf bo‘lsin`
  return ''
}

const validate = (f: RegistrationData) => ({
  firstName: nameError(f.firstName, 'Ism'),
  lastName: nameError(f.lastName, 'Familiya'),
  age: f.age === '' ? 'Yosh kiritilishi shart'
    : !Number.isInteger(f.age) || f.age < 18 || f.age > 100 ? 'Yosh 18 dan 100 gacha bo‘lsin' : '',
  email: !f.email.trim() ? 'Email kiritilishi shart'
    : !/^[^\s@]+@[^\s@]+\.[\p{L}]{2,}$/u.test(f.email.trim()) ? 'Email noto‘g‘ri. Masalan: ism@gmail.com' : '',
})

export function Registration({ onDone }: { onDone: () => void }) {
  const tr = useT()
  const [form, setForm] = useState<RegistrationData>(loadSaved)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle')
  const [serverError, setServerError] = useState('')
  const edited = useRef(false)
  const [focused, setFocused] = useState('')
  const saved = status === 'saved'
  const errors = validate(form)

  const update = (patch: Partial<RegistrationData>) => { edited.current = true; setStatus('idle'); setForm((f) => ({ ...f, ...patch })) }

  // Serverdagi ma'lumot (boshqa qurilmada kiritilgan bo'lsa ham) ochiladi; yozib boshlangan bo'lsa ustidan yozilmaydi.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!getBackendSession()) await waitForBackendSession(8000)
      if (cancelled || !getBackendSession()) return
      const remote = await backendGetState(getBackendSession(), 'ct_registration_v1').catch(() => null)
      if (!cancelled && !edited.current && remote && typeof remote === 'object') setForm({ ...EMPTY, ...(remote as Partial<RegistrationData>) })
    })()
    return () => { cancelled = true }
  }, [])

  const save = async () => {
    setTouched({ firstName: true, lastName: true, age: true, email: true })
    if (Object.values(errors).some(Boolean)) return
    localStorage.setItem('ct_registration_v1', JSON.stringify(form))
    localStorage.setItem('ct_user_role_v1', form.role)
    setStatus('saving')
    setServerError('')
    try {
      if (!getBackendSession()) throw new Error('Telegram ichida oching')
      await backendPutState(getBackendSession(), 'ct_registration_v1', form)
      setStatus('saved')
      // "Saqlandi" ko'rinib turgach, orqaga qaytamiz.
      setTimeout(onDone, 700)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Aloqa yo‘q')
      setStatus('local')
    }
  }

  // Majburiy maydon: xato sababi darhol chiqadi; to'g'ri bo'lsa keyingi maydonga o'tganda yashil bo'ladi.
  const required = (key: keyof ReturnType<typeof validate>, label: string, props: { type?: string; inputMode?: 'numeric' | 'email' }) => {
    const value = String(form[key])
    const show = touched[key] || value !== ''
    const error = errors[key]
    return (
      <label className={`cfx-field ${!show ? '' : error ? 'bad' : focused === key ? '' : 'good'}`}>
        <span>{label} *</span>
        <input
          {...props}
          value={value}
          aria-invalid={show && !!error}
          onFocus={() => setFocused(key)}
          onBlur={() => { setFocused(''); setTouched((x) => ({ ...x, [key]: true })) }}
          onChange={(e) => update({ [key]: key === 'age' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value })}
        />
        {show && error && <em>{error}</em>}
      </label>
    )
  }

  const optional = (label: string, value: string, onChange: (v: string) => void, placeholder = '') => (
    <label className="cfx-field">
      <span>{label}</span>
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )

  const ext = form.externalAccounts
  const setExt = (patch: Partial<typeof ext>) => update({ externalAccounts: { ...ext, ...patch } })

  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="users" size={16} /> Siz kimsiz?</h3>
        <div className="role-grid">
          <button type="button" className={form.role === 'copy_trader' ? 'role-card active' : 'role-card'} onClick={() => update({ role: 'copy_trader' })}>
            <Icon name="user" size={20} /><strong>Oddiy copy-trader</strong><small>Boshqa treyderlarni nusxalaydi</small>
          </button>
          <button type="button" className={form.role === 'trader' ? 'role-card active' : 'role-card'} onClick={() => update({ role: 'trader' })}>
            <Icon name="trophy" size={20} /><strong>Treyder</strong><small>O‘z signalini beradi va nusxalanadi</small>
          </button>
        </div>
      </section>

      <section className="panel">
        <h3 className="st-title"><Icon name="user" size={16} /> {tr('basicInformation')}</h3>
        {required('firstName', 'Ism', {})}
        {required('lastName', 'Familiya', {})}
        {required('age', 'Yosh', { inputMode: 'numeric' })}
        {required('email', 'Email', { type: 'email', inputMode: 'email' })}
        {optional('Avatar URL', form.photoUrl, (v) => update({ photoUrl: v }))}
      </section>

      {form.role === 'trader' && (
        <section className="panel">
          <h3 className="st-title"><Icon name="trophy" size={16} /> Treyder ma’lumotlari</h3>
          <TraderTip />
          {optional('Trading boshlangan yil', form.tradingSince, (v) => update({ tradingSince: v }), '2023')}
          {optional('Prop kompaniyalar', form.propCompanies, (v) => update({ propCompanies: v }), 'Kompaniya nomlari')}
          {optional('Umumiy ko‘rsatkichlar', form.results, (v) => update({ results: v }), 'ROI, winrate, drawdown')}
          {optional('Risk', form.risk, (v) => update({ risk: v }), 'Past / O‘rtacha / Yuqori')}
          {optional('Signal turi', form.signalType, (v) => update({ signalType: v }), 'Scalping, swing')}
          {optional('Performance fee %', form.fee, (v) => update({ fee: v }))}
        </section>
      )}

      {form.role === 'trader' && (
        <section className="panel">
          <h3 className="st-title"><Icon name="grid" size={16} /> {tr('externalAccounts')}</h3>
          {optional('Telegram', ext.telegram, (v) => setExt({ telegram: v }), '@username')}
          {optional('Instagram', ext.instagram, (v) => setExt({ instagram: v }), '@instagram')}
          {optional('YouTube', ext.youtube, (v) => setExt({ youtube: v }), '@youtube')}
        </section>
      )}

      {form.role === 'trader' && <PropProofs />}

      <section className="panel">
        <button type="button" className={`btn-primary block st-save ${saved ? 'saved' : ''}`} disabled={status === 'saving'} onClick={save}>
          <Icon name="check" size={16} /> {saved ? 'Saqlandi' : status === 'saving' ? 'Saqlanmoqda…' : 'Saqlash va davom etish'}
        </button>
        {Object.values(touched).some(Boolean) && Object.values(errors).some(Boolean) && (
          <p className="st-error">Yulduzchali maydonlarni to‘g‘ri to‘ldiring.</p>
        )}
        {status === 'local' && <p className="st-error">Faqat shu qurilmada saqlandi, serverga yuborilmadi: {serverError}</p>}
      </section>
    </div>
  )
}
