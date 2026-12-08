// Animatsiyali grafik-GIF: QuickChart kadrlari (M1 shamlar ketma-ket o'sib boradi) -> GIF.
// Telegramda sendAnimation bilan yuboriladi — vijet "jonli" qimirlab turadi.
import pngjsPkg from 'pngjs'
import omggifPkg from 'omggif'
import { buildFrameChartUrl, cleanCandleRows } from './bot.mjs'

const { PNG } = pngjsPkg
const { GifWriter } = omggifPkg

function buildPalette() {
  const colors = []
  const seen = new Set()
  const push = (r, g, b) => {
    const value = ((r & 255) << 16) | ((g & 255) << 8) | (b & 255)
    if (!seen.has(value) && colors.length < 256) { seen.add(value); colors.push(value) }
  }
  push(0x25, 0x63, 0xeb); push(0xdc, 0x26, 0x26); push(0x16, 0xa3, 0x4a); push(0x11, 0x18, 0x27)
  for (let i = 0; i < 32; i++) { const v = Math.round((i * 255) / 31); push(v, v, v) }
  for (const r of [0, 51, 102, 153, 204, 255]) {
    for (const g of [0, 51, 102, 153, 204, 255]) {
      for (const b of [0, 51, 102, 153, 204, 255]) push(r, g, b)
    }
  }
  // GIF palitra uzunligi 2 ning darajasi (2..256) bo'lishi shart.
  while (colors.length < 256) colors.push(0x000000)
  return colors.slice(0, 256)
}

const PALETTE = buildPalette()
const PALETTE_RGB = PALETTE.map((v) => [(v >> 16) & 255, (v >> 8) & 255, v & 255])

function nearestIndex(r, g, b, cache) {
  const key = (r << 16) | (g << 8) | b
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < PALETTE_RGB.length; i++) {
    const [pr, pg, pb] = PALETTE_RGB[i]
    const dr = r - pr; const dg = g - pg; const db = b - pb
    const dist = dr * dr + dg * dg + db * db
    if (dist < bestDist) { bestDist = dist; best = i; if (dist === 0) break }
  }
  cache.set(key, best)
  return best
}

// trade: {symbol, side, volume, entry, sl, tp}; candles: [[ts,o,h,l,c], ...] (M1).
export async function buildAnimatedChartGif(trade, candles, options = {}) {
  const frames = options.frames ?? 10
  const delay = options.delay ?? 15 // yuzdan bir soniya: 15 = 150ms
  const rows = cleanCandleRows(candles).slice(-60)
  if (rows.length < 10) throw new Error('Animatsiya uchun shamlar yetarli emas')

  const counts = []
  for (let i = 0; i < frames; i++) {
    const t = frames === 1 ? 1 : i / (frames - 1)
    counts.push(Math.max(10, Math.round(10 + (rows.length - 10) * t)))
  }
  const urls = counts.map((count) => buildFrameChartUrl(trade, rows, count))
  const buffers = await Promise.all(urls.map(async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) })
    if (!res.ok) throw new Error(`QuickChart ${res.status}`)
    return Buffer.from(await res.arrayBuffer())
  }))
  const pngs = buffers.map((buf) => PNG.sync.read(buf))
  const { width, height } = pngs[0]

  const out = new Uint8Array(12 * 1024 * 1024)
  const writer = new GifWriter(out, width, height, { loop: 0, palette: PALETTE })
  const cache = new Map()
  for (const png of pngs) {
    const px = png.data
    const indexed = new Uint8Array(width * height)
    for (let i = 0, j = 0; i < px.length; i += 4, j++) {
      let r = px[i]; let g = px[i + 1]; let b = px[i + 2]
      const a = px[i + 3]
      if (a < 255) {
        const t = a / 255
        r = Math.round(r * t + 255 * (1 - t))
        g = Math.round(g * t + 255 * (1 - t))
        b = Math.round(b * t + 255 * (1 - t))
      }
      indexed[j] = nearestIndex(r, g, b, cache)
    }
    writer.addFrame(0, 0, width, height, indexed, { delay })
  }
  const length = writer.end()
  if (!(length > 0) || length >= out.length) throw new Error('GIF buferi to‘lmadi')
  return Buffer.from(out.slice(0, length))
}
