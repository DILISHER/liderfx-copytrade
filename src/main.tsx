import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import './copyfx.css'

// Render paytidagi xato qora ekranga aylanmasin: ekranda xato matni va qayta yuklash tugmasi chiqadi.
try {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
} catch (error) {
  const rootEl = document.getElementById('root')
  if (rootEl) {
    rootEl.innerHTML = ''
    const box = document.createElement('div')
    box.style.cssText =
      'position:fixed;inset:0;background:#0e1116;color:#e9eef6;font-family:system-ui,sans-serif;padding:28px 20px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px'
    const text = document.createElement('p')
    text.style.cssText = 'font-size:14px;margin:0'
    text.textContent = `Ilova ochilishda xato: ${error instanceof Error ? error.message : String(error)}`
    const button = document.createElement('button')
    button.textContent = 'Qayta yuklash'
    button.style.cssText =
      'background:#4a9eff;color:#fff;border:none;border-radius:12px;padding:12px 22px;font-size:15px;font-weight:700'
    button.onclick = () => {
      try { localStorage.clear(); sessionStorage.clear() } catch { /* ignore */ }
      window.location.replace('/?cb=' + Date.now())
    }
    box.appendChild(text)
    box.appendChild(button)
    rootEl.appendChild(box)
  }
}
