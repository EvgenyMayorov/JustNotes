import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

export type AuthState =
  | { mode: 'out' }
  | { mode: 'local' }
  | { mode: 'cloud'; userId: string; email: string }

const KEY = 'justnotes:auth'

function readAuth(): AuthState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<AuthState> & { userId?: string; email?: string }
      if (p.mode === 'local') return { mode: 'local' }
      if (p.mode === 'cloud' && p.userId && supabase) {
        return { mode: 'cloud', userId: p.userId, email: p.email ?? '' }
      }
    }
  } catch {
    /* ignore */
  }
  return { mode: 'out' }
}

function writeAuth(a: AuthState) {
  try {
    if (a.mode === 'out') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    /* ignore */
  }
}

export function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Неверный email или пароль'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Этот email уже зарегистрирован'
  if (m.includes('email not confirmed')) return 'Подтвердите email по ссылке из письма'
  if (m.includes('password should be')) return 'Пароль слишком короткий (минимум 6 символов)'
  if (m.includes('valid email') || m.includes('invalid email')) return 'Введите корректный email'
  if (m.includes('rate limit')) return 'Слишком много попыток. Попробуйте позже'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Нет соединения с сервером'
  return message
}

interface AuthValue {
  auth: AuthState
  cloudAvailable: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Возвращает 'confirm', если нужно подтвердить email. */
  signUp: (email: string, password: string) => Promise<'ok' | 'confirm'>
  /** Отправляет письмо для восстановления пароля на указанный email. */
  resetPassword: (email: string) => Promise<void>
  signOut: () => Promise<void>
  enterLocal: () => void
  /** Выйти из локального режима на экран входа (локальные данные сохраняются). */
  leaveLocal: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuthState] = useState<AuthState>(readAuth)

  const setAuth = useCallback((a: AuthState) => {
    writeAuth(a)
    setAuthState(a)
  }, [])

  // Фоновая проверка сессии; приложение стартует мгновенно по кэшу
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let cancelled = false

    client.auth.getSession().then(({ data }) => {
      if (cancelled) return
      const session = data.session
      setAuthState((cur) => {
        if (cur.mode !== 'cloud') return cur
        if (session) {
          const next: AuthState = { mode: 'cloud', userId: session.user.id, email: session.user.email ?? cur.email }
          writeAuth(next)
          return next
        }
        if (navigator.onLine) {
          writeAuth({ mode: 'out' })
          return { mode: 'out' }
        }
        return cur
      })
    })

    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setAuthState((cur) => {
          if (cur.mode !== 'cloud') return cur
          writeAuth({ mode: 'out' })
          return { mode: 'out' }
        })
      } else if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')) {
        setAuthState((cur) => {
          if (cur.mode === 'local') return cur
          const next: AuthState = { mode: 'cloud', userId: session.user.id, email: session.user.email ?? '' }
          if (cur.mode === 'cloud' && cur.userId === next.userId && cur.email === next.email) return cur
          writeAuth(next)
          return next
        })
      }
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback<AuthValue['signIn']>(
    async (email, password) => {
      if (!supabase) throw new Error('Supabase не настроен')
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(translateAuthError(error.message))
      if (!data.user) throw new Error('Не удалось войти')
      setAuth({ mode: 'cloud', userId: data.user.id, email: data.user.email ?? email })
    },
    [setAuth],
  )

  const signUp = useCallback<AuthValue['signUp']>(
    async (email, password) => {
      if (!supabase) throw new Error('Supabase не настроен')
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) throw new Error(translateAuthError(error.message))
      if (data.session && data.user) {
        setAuth({ mode: 'cloud', userId: data.user.id, email: data.user.email ?? email })
        return 'ok'
      }
      return 'confirm'
    },
    [setAuth],
  )

  const resetPassword = useCallback<AuthValue['resetPassword']>(
    async (email) => {
      if (!supabase) throw new Error('Supabase не настроен')
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      if (error) throw new Error(translateAuthError(error.message))
    },
    [],
  )

  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut()
    } catch {
      /* офлайн: всё равно выходим локально */
    }
    setAuth({ mode: 'out' })
  }, [setAuth])

  const enterLocal = useCallback(() => setAuth({ mode: 'local' }), [setAuth])
  const leaveLocal = useCallback(() => setAuth({ mode: 'out' }), [setAuth])

  const value = useMemo<AuthValue>(
    () => ({ auth, cloudAvailable: supabase !== null, signIn, signUp, resetPassword, signOut, enterLocal, leaveLocal }),
    [auth, signIn, signUp, resetPassword, signOut, enterLocal, leaveLocal],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export function dataStorageKey(userId: string | null): string {
  return `justnotes:data:${userId ?? 'local'}`
}
