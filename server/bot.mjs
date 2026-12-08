// Telegram bot yordamchilari: grafik-vijdet URLsi, inline tugmalar, callback parsing.
// Sof funksiyalar — tarmoqqa chiqmaydi, unit test bilan tekshiriladi.
import { COPY_MAGIC } from '../vps/copy.mjs'

export function isCopyPosition(pos) {
  return Number(pos?.magic) === COPY_MAGIC || String(pos?.comment ?? '').startsWith('LF:')
}

export function parseCommandCallback(data) {
  const match = String(data ?? '').match(/^lf:(close|be):([A-Za-z0-9-]{8,64})$/)
  if (!match) return null
  return { action: match[1], accountId: match[2] }
}

export function commandTypeForAction(action) {
  return action === 'be' ? 'breakeven' : 'close_all'
}

// Treyder: SAVE (yopish) + XAVFSIZ (SLni foydaga). Follower: faqat SAVE (nusxalarni yopish).
export function tradeKeyboard(accountId, role) {
  const save = { text: '💾 SAVE — yopish', callback_data: `lf:close:${accountId}` }
  if (role === 'trader') {
    return { inline_keyboard: [[save, { text: '🛡️ XAVFSIZ', callback_data: `lf:be:${accountId}` }]] }
  }
  return { inline_keyboard: [[save]] }
}

function numOf(value) { const n = Number(value); return Number.isFinite(n) ? n : 0 }

export function cleanCandleRows(candles) {
  if (!Array.isArray(candles)) return []
  const rows = []
  for (const row of candles.slice(-120)) {
    if (!Array.isArray(row) || row.length < 5) continue
    const [ts, o, h, l, c] = row.map(Number)
    if (![ts, o, h, l, c].every(Number.isFinite) || !(ts > 0) || !(h >= l)) continue
    rows.push({ ts, o, h, l, c })
  }
  return rows
}

function fmtMinute(ts) {
  const date = new Date(ts * 1000)
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(11, 16) : ''
}

// Haqiqiy M1 (1 minutlik) shamlar grafigi: Yopilish chizig'i + High/Low + Entry/SL/TP.
export function realChartConfig(trade, rows) {
  const labels = rows.map((row) => fmtMinute(row.ts))
  const flat = (value) => rows.map(() => value)
  const datasets = [
    { label: 'High', data: rows.map((row) => row.h), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    { label: 'Low', data: rows.map((row) => row.l), borderColor: 'rgba(37,99,235,0.35)', borderWidth: 1, pointRadius: 0, fill: false },
    {
      label: 'Close · M1', data: rows.map((row) => row.c), borderColor: '#2563eb',
      backgroundColor: 'rgba(37,99,235,0.12)', fill: true, borderWidth: 2, pointRadius: 0, tension: 0,
    },
  ]
  const sl = numOf(trade.sl); const tp = numOf(trade.tp); const entry = numOf(trade.entry)
  if (sl > 0) datasets.push({ label: `SL ${sl}`, data: flat(sl), borderColor: '#dc2626', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (tp > 0) datasets.push({ label: `TP ${tp}`, data: flat(tp), borderColor: '#16a34a', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (entry > 0) datasets.push({ label: `Entry ${entry}`, data: flat(entry), borderColor: '#111827', borderDash: [2, 3], fill: false, pointRadius: 0 })
  return {
    type: 'line',
    data: { labels, datasets },
    options: {
      plugins: {
        title: { display: true, text: `${trade.symbol} · M1 · ${trade.side} · ${trade.volume} lot` },
        legend: { labels: { boxWidth: 12 } },
      },
      scales: { y: { title: { display: true, text: String(trade.symbol) } } },
    },
  }
}

function schematicConfig(trade) {
  const entry = numOf(trade.entry)
  const current = numOf(trade.current) || entry
  const sl = numOf(trade.sl); const tp = numOf(trade.tp)
  const datasets = [
    {
      label: 'Narx', data: [entry, current], borderColor: '#2563eb',
      backgroundColor: 'rgba(37,99,235,0.18)', fill: true, tension: 0, pointRadius: 4,
    },
  ]
  if (sl > 0) datasets.push({ label: `SL ${sl}`, data: [sl, sl], borderColor: '#dc2626', borderDash: [7, 5], fill: false, pointRadius: 0 })
  if (tp > 0) datasets.push({ label: `TP ${tp}`, data: [tp, tp], borderColor: '#16a34a', borderDash: [7, 5], fill: false, pointRadius: 0 })
  datasets.push({ label: `Entry ${entry}`, data: [entry, entry], borderColor: '#111827', borderDash: [2, 3], fill: false, pointRadius: 0 })
  return {
    type: 'line',
    data: { labels: ['Ochilish', 'Hozir'], datasets },
    options: {
      plugins: {
        title: { display: true, text: `${trade.symbol} · ${trade.side} · ${trade.volume} lot` },
        legend: { labels: { boxWidth: 12 } },
      },
      scales: { y: { title: { display: true, text: String(trade.symbol) } } },
    },
  }
}

// Grafik-vijdet URLsi (statik zaxira). Shamlar bo'lsa — haqiqiy M1 grafik.
export function buildChartUrl(trade, candles) {
  const rows = cleanCandleRows(candles)
  const config = rows.length >= 2 ? realChartConfig(trade, rows) : schematicConfig(trade)
  return `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(config))}&w=900&h=500&backgroundColor=white`
}

export function tradeCaption({ symbol, side, volume, entry, current, sl, tp, profit, isCopy }) {
  const fmt = (value) => { const n = Number(value); return Number.isFinite(n) ? String(n) : '—' }
  const lines = [
    `${side === 'SELL' ? '🔻' : '📈'} ${symbol} · ${side} · ${volume} lot${isCopy ? ' · nusxa' : ''}`,
    `Ochilish: ${fmt(entry)}${current ? ` · Hozir: ${fmt(current)}` : ''}`,
  ]
  if (Number(sl) > 0) lines.push(`SL: ${fmt(sl)}`)
  if (Number(tp) > 0) lines.push(`TP: ${fmt(tp)}`)
  if (profit != null && Number.isFinite(Number(profit))) {
    lines.push(`Suzuvchi: ${Number(profit) >= 0 ? '+' : ''}${fmt(profit)}`)
  }
  return lines.join('\n')
}

// ---- Telegram HTML vijet (Bot API 10.4): chat ichida jonli MT5-grafik ----
// Kod bir marta yuboriladi, bot har 3 soniyada chat_data ni yangilab boradi (≤1024 bayt).
// Vijet canvasda shamlarni chizadi va narxni rAF bilan silliq animatsiya qiladi.

function widgetScale(base) {
  if (base < 20) return 100000
  if (base < 200) return 10000
  if (base < 5000) return 1000
  return 100
}

function widgetDigits(scale) {
  if (scale === 100000) return 5
  if (scale === 10000) return 4
  if (scale === 1000) return 3
  return 2
}

// Bitim + M1 shamlar -> vijet holati (JSON, ≤1024 bayt). Narxlar bazaga nisbatan butun sonlarda.
export function buildWidgetState(trade, candles) {
  const rows = cleanCandleRows(candles).slice(-36)
  const entry = numOf(trade.entry)
  const baseRaw = rows.length ? rows[0].o : entry
  const sc = widgetScale(baseRaw)
  const bs = Math.round(baseRaw * sc) / sc
  const off = (value) => Math.round((numOf(value) - bs) * sc)
  const state = {
    s: String(trade.symbol ?? '').slice(0, 12),
    side: trade.side === 'SELL' ? -1 : 1,
    v: numOf(trade.volume),
    bs,
    sc,
    d: widgetDigits(sc),
    e: off(entry),
    sl: numOf(trade.sl) > 0 ? off(trade.sl) : 0,
    tp: numOf(trade.tp) > 0 ? off(trade.tp) : 0,
    p: off(trade.current),
    pr: Math.round((numOf(trade.profit)) * 100) / 100,
    t: rows.length ? rows[rows.length - 1].ts : Math.floor(Date.now() / 1000),
    tk: numOf(trade.ticket),
    r: trade.role === 'trader' ? 1 : 0,
    k: rows.map((row) => [off(row.o), off(row.h), off(row.l), off(row.c)]),
  }
  let json = JSON.stringify(state)
  while (Buffer.byteLength(json, 'utf8') > 1024 && state.k.length > 8) {
    state.k.shift()
    json = JSON.stringify(state)
  }
  return json
}

export function buildChartWidgetHtml() {
  return `<style>
body{margin:0;font-family:system-ui,sans-serif;color:var(--tg-theme-text-color)}
.h{display:flex;justify-content:space-between;align-items:baseline;padding:2px 2px 4px}
.s{font-weight:700;font-size:15px}
.p{font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.pr{font-size:12px;font-weight:700;margin-left:6px}
canvas{width:100%;height:150px;display:block;touch-action:none}
.b{display:flex;gap:8px;margin-top:6px}
button{flex:1;border:none;border-radius:10px;padding:9px 0;font-size:13px;font-weight:700;cursor:pointer}
.save{background:#16a34a;color:#fff}
.safe{background:#2563eb;color:#fff}
.m{font-size:11px;color:var(--tg-theme-hint-color);min-height:14px;margin-top:4px}
</style>
<div class="h"><span class="s" id="s"></span><span><span class="p" id="p"></span><span class="pr" id="pr"></span></span></div>
<canvas id="cv" width="640" height="300"></canvas>
<div class="b" id="b"></div>
<div class="m" id="m"></div>
<script>
var W=window.TelegramWidget,x=document.getElementById('cv').getContext('2d');
var S=null,disp=0,from=0,t0=0,raf=0;
function fm(v){return v.toFixed(S?S.d:2)}
function tm(ts){var d=new Date(ts*1000);return('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)}
function pal(){var t=(W&&W.themeParams)||{};return{tx:t.text_color||'#e9eef6',h:t.hint_color||'#8b95a5',u:'#2ecc8f',d:'#ff5f70',b:t.button_color||'#4a9eff'}}
function draw(){if(!S)return;var P=pal(),cv=x.canvas,w=cv.width,h=cv.height;x.clearRect(0,0,w,h);
var ea=S.bs+S.e/S.sc,sa=S.sl?S.bs+S.sl/S.sc:0,ta=S.tp?S.bs+S.tp/S.sc:0;
var mn=disp,mx=disp;function ext(v){if(v<mn)mn=v;if(v>mx)mx=v}
ext(ea);if(sa)ext(sa);if(ta)ext(ta);
S.k.forEach(function(c){ext(S.bs+c[1]/S.sc);ext(S.bs+c[2]/S.sc)});
if(mx-mn<1e-9){mx+=1;mn-=1}var pd=(mx-mn)*0.12;mn-=pd;mx+=pd;
function X(i){return 24+i*(w-36)/Math.max(1,S.k.length-1)}
function Y(v){return h-26-((v-mn)/(mx-mn))*(h-52)}
function lvl(v,col,txt,dash){if(!v)return;x.strokeStyle=col;x.setLineDash(dash||[]);x.beginPath();x.moveTo(20,Y(v));x.lineTo(w-6,Y(v));x.stroke();x.setLineDash([]);x.fillStyle=col;x.font='700 19px system-ui';x.fillText(txt,24,Y(v)-5)}
lvl(ta,'#16a34a','TP '+fm(ta));lvl(ea,P.h,'Entry '+fm(ea),[5,4]);lvl(sa,'#dc2626','SL '+fm(sa));
S.k.forEach(function(c,i){var o=S.bs+c[0]/S.sc,hi=S.bs+c[1]/S.sc,lo=S.bs+c[2]/S.sc,cl=S.bs+c[3]/S.sc;var col=cl>=o?P.u:P.d,cx=X(i);x.strokeStyle=col;x.lineWidth=2;x.beginPath();x.moveTo(cx,Y(hi));x.lineTo(cx,Y(lo));x.stroke();x.fillStyle=col;var y1=Y(Math.max(o,cl)),y2=Y(Math.min(o,cl));x.fillRect(cx-5,y1,10,Math.max(2,y2-y1))});
x.fillStyle=P.h;x.font='17px system-ui';
if(S.k.length){x.fillText(tm(S.t-(S.k.length-1)*60),24,h-6);var lt=tm(S.t);x.fillText(lt,w-24-x.measureText(lt).width,h-6)}
var lx=S.k.length?X(S.k.length-1):w-24;
x.strokeStyle=P.b;x.setLineDash([2,3]);x.beginPath();x.moveTo(20,Y(disp));x.lineTo(w-6,Y(disp));x.stroke();x.setLineDash([]);
x.fillStyle=P.b;x.beginPath();x.arc(lx,Y(disp),5+2*Math.sin(Date.now()/280),0,7);x.fill();
x.fillStyle=P.b;x.font='700 19px system-ui';var pt=fm(disp);x.fillText(pt,Math.min(w-70,lx+10),Y(disp)-8)}
function renderPrice(){var pe=document.getElementById('p');if(pe)pe.textContent=fm(disp)}
function render(){if(!S)return;
document.getElementById('s').textContent=S.s+' '+(S.side>0?'BUY':'SELL')+' '+S.v+' lot';
var pe=document.getElementById('p');pe.textContent=fm(disp);pe.style.color=S.pr>=0?'#2ecc8f':'#ff5f70';
var pr=document.getElementById('pr');pr.textContent=(S.pr>=0?'+':'')+S.pr.toFixed(2);pr.style.color=S.pr>=0?'#2ecc8f':'#ff5f70';
var bb=document.getElementById('b');bb.innerHTML='';
if(S.closed){document.getElementById('m').textContent='✅ Bitim yopildi'}
else{var b1=document.createElement('button');b1.className='save';b1.textContent='💾 SAVE';b1.addEventListener('click',function(){ask('c')});bb.appendChild(b1);
if(S.r){var b2=document.createElement('button');b2.className='safe';b2.textContent='🛡️ XAVFSIZ';b2.addEventListener('click',function(){ask('b')});bb.appendChild(b2)}}
draw()}
function anim(){if(!S)return;var k=Math.min(1,(Date.now()-t0)/500);disp=from+(S.pa-from)*k;draw();renderPrice();if(k<1)raf=requestAnimationFrame(anim)}
function apply(st){if(!st||!st.s)return;S=st;S.pa=S.bs+S.p/S.sc;from=disp||S.pa;t0=Date.now();if(raf)cancelAnimationFrame(raf);raf=requestAnimationFrame(anim);render()}
function ask(a){var m=document.getElementById('m');m.textContent='Yuborilmoqda…';W.request(a+S.tk).then(function(r){try{var j=JSON.parse(r.result||'{}');if(j.m)m.textContent=j.m;if(j.s)apply(j.s)}catch(e){m.textContent='Yuborildi'}},function(e){m.textContent='Xato: '+(e.code||'FAILED')})}
function load(){try{var st=JSON.parse(W.chatData);if(st&&st.s){S=st;S.pa=S.bs+S.p/S.sc;disp=S.pa;render()}}catch(e){}}
if(W){W.onEvent('chatDataChanged',function(){try{apply(JSON.parse(W.chatData))}catch(e){}});W.onEvent('themeChanged',function(){draw()});load();
W.request('r'+(S?S.tk:0)).then(function(r){try{var j=JSON.parse(r.result||'{}');if(j.s)apply(j.s)}catch(e){}}).catch(function(){});
if(W.ready)W.ready()}
</script>`
}
