import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  register as apiRegister,
  login as apiLogin,
  changePassword as apiChangePassword,
  saveTokenAndUser,
  clearAuthStorage,
  getTokenFromStorage,
  getUserFromStorage,
} from './api'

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
      if (p.mode === 'cloud' && p.userId && p.email) {
        return { mode: 'cloud', userId: p.userId, email: p.email }
      }
    }
  } catch {
    /* ignore */
  }
  // Если есть сохранённый токен и пользователь — восстанавливаем облачную сессию
  const token = getTokenFromStorage()
  const user = getUserFromStorage()
  if (token && user && user.email) {
    return { mode: 'cloud', userId: user.id, email: user.email }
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
  if (m.includes('invalid login credentials') || m.includes('invalid email or password') || m.includes('invalid password'))
    return 'Неверный email или пароль'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Этот email уже зарегистрирован'
  if (m.includes('password should be')) return 'Пароль слишком короткий (минимум 6 символов)'
  if (m.includes('valid email')) return 'Введите корректный email'
  if (m.includes('rate limit')) return 'Слишком много попыток. Попробуйте позже'
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('timeout') || m.includes('aborted'))
    return 'Нет соединения с сервером'
  return message
}

interface AuthValue {
  auth: AuthState
  cloudAvailable: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  /** Меняет пароль текущего пользователя (требуется Bearer token). */
  changePassword: (password: string) => Promise<void>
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

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin(email.trim(), password)
      saveTokenAndUser(res.token, res.user)
      setAuth({ mode: 'cloud', userId: res.user.id, email: res.user.email ?? email })
    },
    [setAuth],
  )

  const signUp = useCallback(
    async (email: string, password: string) => {
      const res = await apiRegister(email.trim(), password)
      saveTokenAndUser(res.token, res.user)
      setAuth({ mode: 'cloud', userId: res.user.id, email: res.user.email ?? email })
    },
    [setAuth],
  )

  const changePassword = useCallback(async (password: string) => {
    const token = getTokenFromStorage()
    if (!token) throw new Error('Не найден токен авторизации. Войдите заново.')
    await apiChangePassword(password, token)
  }, [])

  const signOut = useCallback(async () => {
    clearAuthStorage()
    setAuth({ mode: 'out' })
  }, [setAuth])

  const enterLocal = useCallback(() => setAuth({ mode: 'local' }), [setAuth])
  const leaveLocal = useCallback(() => setAuth({ mode: 'out' }), [setAuth])

  const value = useMemo<AuthValue>(
    () => ({
      auth,
      cloudAvailable: true,
      signIn,
      signUp,
      changePassword,
      signOut,
      enterLocal,
      leaveLocal,
    }),
    [auth, signIn, signUp, changePassword, signOut, enterLocal, leaveLocal],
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
