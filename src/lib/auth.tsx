import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import type { Persisted } from './persist'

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

// Функция переноса локальных данных в облако при входе по почте
function mergeLocalIntoCloud(userId: string) {
  try {
    const raw = localStorage.getItem('justnotes:data:local')
    if (!raw) return
    const local = JSON.parse(raw) as Persisted
    if (!local.folders?.length && !local.notes?.length) return
    const cloudKey = `justnotes:data:${userId}`
    let cloud: Persisted = { folders: [], notes: [], dirtyFolders: [], dirtyNotes: [], deleted: [] }
    const cloudRaw = localStorage.getItem(cloudKey)
    if (cloudRaw) {
      try {
        const p = JSON.parse(cloudRaw) as Partial<Persisted>
        cloud = { folders: p.folders ?? [], notes: p.notes ?? [], dirtyFolders: p.dirtyFolders ?? [], dirtyNotes: p.dirtyNotes ?? [], deleted: p.deleted ?? [] }
      } catch {}
    }
    const merged: Persisted = {
      ...cloud,
      folders: [...cloud.folders, ...local.folders],
      notes: [...cloud.notes, ...local.notes],
      dirtyFolders: Array.from(new Set([...cloud.dirtyFolders, ...local.dirtyFolders])),
      dirtyNotes: Array.from(new Set([...cloud.dirtyNotes, ...local.dirtyNotes])),
      deleted: cloud.deleted,
    }
    localStorage.setItem(cloudKey, JSON.stringify(merged))
  } catch {}
}

export function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Неверный email или пароль'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Этот email уже зарегистрирован'
  if (m.includes('email not confirmed')) return 'Проверьте почту для подтверждения регистрации'
  if (m.includes('password should be')) return 'Пароль слишком короткий (минимум 6 символов)'
  if (m.includes('valid email') || m.includes('invalid email')) return 'Введите корректный email'
  if (m.includes('rate limit')) return 'Слишком много попыток. Попробуйте позже'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Нет соединения с сервером'
  return message
}

interface AuthValue {
  auth: AuthState
  /** Есть ли при переходе по ссылке из письма восстановления пароля. */
  recovery: boolean
  /** Сбросить флаг восстановления и перейти в обычный режим приложения. */
  clearRecovery: () => void
  cloudAvailable: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Возвращает 'confirm', если нужно подтвердить email. */
  signUp: (email: string, password: string) => Promise<'ok' | 'confirm'>
  /** Отправляет письмо для восстановления пароля на указанный email. */
  resetPassword: (email: string) => Promise<void>
  /** Меняет пароль текущего пользователя. */
  changePassword: (password: string) => Promise<void>
  signOut: () => Promise<void>
  enterLocal: () => void
  /** Выйти из локального режима на экран входа (локальные данные сохраняются). */
  leaveLocal: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

const AUTH_TIMEOUT_MS = 10_000

/** Гоняем промисы Supabase с таймаутом 10 с, чтобы пользователь никогда не зависал на бесконечной загрузке. */
function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Превышено время ожидания запроса к серверу (10 секунд)')), AUTH_TIMEOUT_MS)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuthState] = useState<AuthState>(readAuth)
  const [recovery, setRecovery] = useState(false)
  const prevAuthRef = useRef<AuthState>(auth)

  const clearRecovery = useCallback(() => setRecovery(false), [])

  const setAuth = useCallback((a: AuthState) => {
    const prev = auth
    writeAuth(a)
    setAuthState(a)
    prevAuthRef.current = prev
  }, [auth])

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
      } else if (event === 'PASSWORD_RECOVERY') {
        // Пользователь перешёл по ссылке из письма восстановления пароля
        setRecovery(true)
        if (session) {
          const next: AuthState = { mode: 'cloud', userId: session.user.id, email: session.user.email ?? '' }
          writeAuth(next)
          setAuthState(next)
        }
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
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({ email, password }),
      )
      if (error) throw new Error(translateAuthError(error.message))
      if (!data.user) throw new Error('Не удалось войти')
      // При входе по почте локальные папки и заметки переносятся в облачную базу
      if (prevAuthRef.current.mode === 'local') mergeLocalIntoCloud(data.user.id)
      setAuth({ mode: 'cloud', userId: data.user.id, email: data.user.email ?? email })
    },
    [setAuth],
  )

  const signUp = useCallback<AuthValue['signUp']>(
    async (email, password) => {
      if (!supabase) throw new Error('Supabase не настроен')
      const { data, error } = await withTimeout(
        supabase.auth.signUp({ email, password }),
      )
      if (error) throw new Error(translateAuthError(error.message))
      if (data.session && data.user) {
        if (prevAuthRef.current.mode === 'local') mergeLocalIntoCloud(data.user.id)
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
      const { error } = await withTimeout(
        supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + window.location.pathname,
        }),
      )
      if (error) throw new Error(translateAuthError(error.message))
    },
    [],
  )

  const changePassword = useCallback<AuthValue['changePassword']>(async (password) => {
    if (!supabase) throw new Error('Supabase не настроен')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(translateAuthError(error.message))
  }, [])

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
    () => ({
      auth,
      recovery,
      clearRecovery,
      cloudAvailable: supabase !== null,
      signIn,
      signUp,
      resetPassword,
      changePassword,
      signOut,
      enterLocal,
      leaveLocal,
    }),
    [auth, recovery, clearRecovery, signIn, signUp, resetPassword, changePassword, signOut, enterLocal, leaveLocal],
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
