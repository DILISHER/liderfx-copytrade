import { Icon } from './Icons'

export function HelpPage() {
  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="support" size={16} /> Yordam va aloqa</h3>
        <p className="st-text">Savol yoki muammo bo‘lsa, botimizga yozing. MT5 parolingizni hech kimga yubormang.</p>
        <a className="btn-primary block st-link" href="https://t.me/LiderFX_bot" target="_blank" rel="noreferrer">@LiderFX_bot</a>
      </section>
    </div>
  )
}
