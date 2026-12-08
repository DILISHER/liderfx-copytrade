import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

// Bitta noto'g'ri yozuv butun Mini App ni oq ekranga aylantirmasin.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LiderFX UI xatosi:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="screen">
          <div className="empty-card" style={{ background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}>
            <strong>Bu sahifada xatolik yuz berdi</strong>
            <p>{this.state.error.message}</p>
            <button className="btn-outline" type="button" onClick={() => window.location.reload()}>
              Sahifani yangilash
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
