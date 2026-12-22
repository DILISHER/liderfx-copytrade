// Ilova qulfi: PIN xeshi va Face ID (Telegram BiometricManager). Faqat shu qurilmada saqlanadi.
export const PIN_KEY = 'ct_pin_v1'
export const BIO_KEY = 'ct_faceid_v1'

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

async function derive(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256))
}

export const hasPin = () => { try { return Boolean(localStorage.getItem(PIN_KEY)) } catch { return false } }

export async function savePin(pin: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
  localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash: await derive(pin, salt) }))
}

export async function checkPin(pin: string): Promise<boolean> {
  try {
    const { salt, hash } = JSON.parse(localStorage.getItem(PIN_KEY) ?? '')
    return (await derive(pin, salt)) === hash
  } catch { return false }
}

export function removePin() {
  localStorage.removeItem(PIN_KEY)
  localStorage.removeItem(BIO_KEY)
}

interface Biometric {
  isInited: boolean
  isBiometricAvailable: boolean
  isAccessGranted: boolean
  init: (cb?: () => void) => void
  requestAccess: (p: { reason: string }, cb: (ok: boolean) => void) => void
  authenticate: (p: { reason: string }, cb: (ok: boolean) => void) => void
}

// Tayyor bo'lmasa yoki qurilma qo'llamasa null.
export function biometric(): Promise<Biometric | null> {
  const app = window.Telegram?.WebApp as unknown as { BiometricManager?: Biometric; isVersionAtLeast?: (v: string) => boolean } | undefined
  const bio = app?.BiometricManager
  if (!bio || !app?.isVersionAtLeast?.('7.2')) return Promise.resolve(null)
  return new Promise((resolve) => {
    const done = () => resolve(bio.isBiometricAvailable ? bio : null)
    if (bio.isInited) done()
    else { window.setTimeout(() => resolve(null), 3000); bio.init(done) }
  })
}

export const faceIdOn = () => { try { return localStorage.getItem(BIO_KEY) === '1' } catch { return false } }

export async function enableFaceId(): Promise<boolean> {
  const bio = await biometric()
  if (!bio) return false
  const ok = await new Promise<boolean>((resolve) => {
    const auth = () => bio.authenticate({ reason: 'Face ID ni yoqish' }, resolve)
    if (bio.isAccessGranted) auth()
    else bio.requestAccess({ reason: 'Ilovani Face ID bilan ochish' }, (granted) => (granted ? auth() : resolve(false)))
  })
  if (ok) localStorage.setItem(BIO_KEY, '1')
  return ok
}

export async function unlockWithFaceId(): Promise<boolean> {
  const bio = await biometric()
  if (!bio || !bio.isAccessGranted) return false
  return new Promise((resolve) => bio.authenticate({ reason: 'Ilovani ochish' }, resolve))
}
