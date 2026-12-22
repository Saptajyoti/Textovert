import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../contexts/useTheme.js'

const LABELS = {
  dark: 'Theme: Dark (switch to Light)',
  light: 'Theme: Light (switch to System)',
  system: 'Theme: System (switch to Dark)',
}

export default function ThemeToggle({ className = '', showLabel = false }) {
  const { mode, cycleTheme } = useTheme()
  const Icon = mode === 'light' ? Sun : mode === 'system' ? Monitor : Moon

  return (
    <button
      type="button"
      className={`icon-btn theme-toggle ${className}`.trim()}
      onClick={cycleTheme}
      aria-label={LABELS[mode]}
      title={LABELS[mode]}
    >
      <Icon size={18} aria-hidden="true" />
      {showLabel && <span className="theme-toggle-label">{mode[0].toUpperCase() + mode.slice(1)}</span>}
    </button>
  )
}
