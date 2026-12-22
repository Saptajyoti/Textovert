import { useCallback, useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './themeContext.js'

const STORAGE_KEY = 'textovert-theme'

function readStoredTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value === 'dark' || value === 'light' || value === 'system') return value
  } catch {
    // Ignore storage errors (private browsing, etc.)
  }
  return 'dark'
}

function readSystemTheme() {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches) {
    return 'light'
  }
  return 'dark'
}

function applyTheme(resolved) {
  document.documentElement.setAttribute('data-theme', resolved)
  const themeColor = resolved === 'light' ? '#F8F1F2' : '#1D1015'
  document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => {
    tag.setAttribute('content', themeColor)
  })
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readStoredTheme)
  const [systemTheme, setSystemTheme] = useState(readSystemTheme)
  const resolved = mode === 'system' ? systemTheme : mode

  useEffect(() => {
    applyTheme(resolved)
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // Ignore storage errors
    }
  }, [mode, resolved])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const handleChange = () => setSystemTheme(media.matches ? 'light' : 'dark')
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  const setMode = useCallback((nextMode) => {
    if (nextMode === 'dark' || nextMode === 'light' || nextMode === 'system') {
      setModeState(nextMode)
    }
  }, [])

  const cycleTheme = useCallback(() => {
    setModeState((current) => {
      if (current === 'dark') return 'light'
      if (current === 'light') return 'system'
      return 'dark'
    })
  }, [])

  const value = useMemo(() => ({
    mode,
    theme: resolved,
    setMode,
    cycleTheme,
  }), [mode, resolved, setMode, cycleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
