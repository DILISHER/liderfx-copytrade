// Prop imtihon / payout hujjatlarini tekshirish. Fayllar serverda saqlanmaydi: tekshiruvchiga Telegram orqali boradi.
export const PROP_SCHEMA = `CREATE TABLE IF NOT EXISTS prop_proofs (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  firm TEXT NOT NULL,
  phase TEXT NOT NULL,
  account_size REAL,
  payout REAL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT
)`

export const PHASES = { phase1: '1-bosqichdan o‘tgan', phase2: '2-bosqichdan o‘tgan', funded: 'Funded hisob' }
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }
const MAX_BYTES = 5 * 1024 * 1024

function file(input, label) {
  const ext = TYPES[input?.type]
  if (!ext) return { error: `${label}: rasm (JPG, PNG) yoki PDF yuklang` }
  const data = Buffer.from(String(input.data ?? ''), 'base64')
  if (!data.length || data.length > MAX_BYTES) return { error: `${label}: fayl 5 MB dan oshmasin` }
  const magic = { jpg: 'ffd8ff', png: '89504e47', webp: '52494646', pdf: '25504446' }[ext]
  if (!data.subarray(0, 4).toString('hex').startsWith(magic)) return { error: `${label}: fayl turi mos emas` }
  return { data, type: input.type, ext }
}

export function validateProof(body) {
  const firm = String(body?.firm ?? '').trim().slice(0, 60)
  if (firm.length < 2) return { ok: false, error: 'Prop kompaniya nomini yozing' }
  if (!PHASES[body.phase]) return { ok: false, error: 'Bosqichni tanlang' }
  const size = Number(body.accountSize)
  if (!(size > 0 && size <= 10_000_000)) return { ok: false, error: 'Hisob hajmini yozing' }
  const payout = body.hasPayout ? Number(body.payout) : null
  if (body.hasPayout && !(payout > 0 && payout <= 10_000_000)) return { ok: false, error: 'Yechilgan summani yozing' }
  const certificate = file(body.certificate, 'Sertifikat')
  if (certificate.error) return { ok: false, error: certificate.error }
  const proof = body.hasPayout ? file(body.payoutProof, 'Pul yechilgani isboti') : null
  if (proof?.error) return { ok: false, error: proof.error }
  return { ok: true, value: { firm, phase: body.phase, accountSize: size, payout, certificate, proof } }
}

export function parseReviewCallback(data) {
  const m = /^prop:(ok|no):([A-Za-z0-9-]{8,64})$/.exec(String(data ?? ''))
  return m ? { approve: m[1] === 'ok', id: m[2] } : null
}
