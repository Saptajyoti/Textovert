import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="error-boundary-page">
      <section className="glass-crystal glass-grain error-boundary-card">
        <span className="eyebrow">PAGE NOT FOUND</span>
        <h1>This room is quiet.</h1>
        <p>The page you’re looking for doesn’t exist or may have moved.</p>
        <Link className="btn btn-primary" to="/">
          <ArrowLeft size={16} aria-hidden="true" /> Return home
        </Link>
      </section>
    </main>
  )
}

