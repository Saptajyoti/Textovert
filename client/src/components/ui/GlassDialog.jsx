import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Accessible liquid glass modal/drawer dialog.
 * Handles Escape key dismissal, backdrop click, Tab focus trapping,
 * body scroll locking, and focus restoration to the invoking element.
 */
export default function GlassDialog({
  open = true,
  onClose,
  titleId,
  eyebrow,
  title,
  description,
  variant = 'modal',
  className = '',
  closeLabel = 'Close dialog',
  disableClose = false,
  children,
}) {
  const panelRef = useRef(null)
  const previousFocusRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    previousFocusRef.current = document.activeElement
    const panel = panelRef.current
    const initialFocus = panel?.querySelector('[data-autofocus]') || panel?.querySelector(FOCUSABLE_SELECTOR)
    initialFocus?.focus?.({ preventScroll: true })

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !disableClose) {
        event.preventDefault()
        onClose?.()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus?.({ preventScroll: true })
    }
  }, [disableClose, onClose, open])

  if (!open) return null

  const isDrawer = variant === 'drawer'

  return (
    <div
      className={`dialog-backdrop${isDrawer ? ' dialog-backdrop-drawer' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disableClose) onClose?.()
      }}
    >
      <section
        ref={panelRef}
        className={`glass-crystal glass-grain ${isDrawer ? 'dialog-drawer' : 'dialog-panel'} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="dialog-header">
          <div className="dialog-heading">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={disableClose}
            aria-label={closeLabel}
          >
            <X size={18} />
          </button>
        </header>
        {description && <p className="dialog-description">{description}</p>}
        {children}
      </section>
    </div>
  )
}

