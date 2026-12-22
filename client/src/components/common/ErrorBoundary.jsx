import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    }
  }

  componentDidCatch(error) {
    console.error('[ui] Unhandled render error:', error)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <main className="error-boundary-page">
        <div className="ambient-mesh" aria-hidden="true">
          <div className="ambient-orb ambient-orb-1" />
          <div className="ambient-orb ambient-orb-2" />
        </div>
        <section className="glass-crystal glass-grain error-boundary-card" role="alert">
          <span className="eyebrow">SOMETHING WENT WRONG</span>
          <h1>We hit an unexpected pause.</h1>
          <p>{this.state.message}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload Textovert
          </button>
        </section>
      </main>
    )
  }
}

