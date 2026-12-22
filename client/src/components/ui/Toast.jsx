import { Check } from 'lucide-react'

export default function Toast({ message }) {
  if (!message) return null
  return (
    <div className="toast glass-crystal" role="status" aria-live="polite">
      <Check size={14} aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}

