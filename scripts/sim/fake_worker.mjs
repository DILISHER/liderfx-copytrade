// mt5_worker.py o'rnini bosuvchi soxta worker: MT5 o'rniga sim broker (HTTP) bilan gaplashadi.
const BROKER = process.env.SIM_BROKER
const login = process.env.MT5_LOGIN
const call = async (path, body) => (await fetch(`${BROKER}${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : undefined)).json()
const emit = (m) => process.stdout.write(JSON.stringify(m) + '\n')
const account = await call(`/account?login=${login}`)
if (process.env.WORKER_ACTION === 'account') { emit({ ok: true, account }); process.exit(0) }
emit({ type: 'ready', login, account })
// SIM_LATENCY: broker sekin bajarsa (haqiqiy worker kabi buyruqlar navbat bilan, oqim kutib turadi).
const LATENCY = Number(process.env.SIM_LATENCY || 0)
let queue = Promise.resolve()
let pending = 0
let buf = ''
process.stdin.on('data', (chunk) => {
  buf += chunk
  let i
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1)
    const command = JSON.parse(line)
    pending++
    queue = queue.then(async () => {
      if (LATENCY) await new Promise((r) => setTimeout(r, LATENCY))
      emit({ type: 'result', id: command.id, ...(await call(`/command?login=${login}`, command)) })
      pending--
    })
  }
})
process.stdin.on('end', () => process.exit(0))
let busy = false
setInterval(async () => {
  if (busy || (LATENCY && pending)) return
  busy = true
  try { emit({ type: 'positions', ...(await call(`/stream?login=${login}`)) }) } catch { process.exit(0) }
  busy = false
}, 120)
