import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type ThemeMode = 'light'

const KEY = 'justnotes:theme'

interface ThemeValue {
  mode: ThemeMode
  resolved: 'light'
  setMode: (m: ThemeMode) => void
  toggle: () => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

function readMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light') return v
  } catch {
    /* localStorage недоступен */
  }
  return 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readMode)

  useEffect(() => {
    document.documentElement.classList.remove('dark')
    document.getElementById('theme-color')?.setAttribute('content', '#F7F5EE')
  }, [])

  const setMode = (m: ThemeMode) => {
    setModeState(m)
    try { localStorage.setItem(KEY, m) } catch { /* ignore */ }
  }

  const toggle = () => setModeState('light')

  const value = useMemo<ThemeValue>(() => ({
    mode,
    resolved: 'light',
    setMode,
    toggle,
  }), [mode])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
