import { MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Brand({ compact = false }) {
  return (
    <Link className={`brand${compact ? ' brand-compact' : ''}`} to="/" aria-label="Textovert home">
      <span className="brand-mark" aria-hidden="true">
        <MessageCircle size={compact ? 20 : 18} strokeWidth={2.1} />
      </span>
      {!compact && <span>textovert</span>}
    </Link>
  )
}
