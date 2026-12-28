import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { useTheme } from '../lib/theme'
import { APP_VERSION } from '../lib/version'
import { Loader2, LogOut, Mail, Lock, Moon, Sun, X } from 'lucide-react'
import type { NotesStore } from '../lib/store'

interface SectionProps {
  title: string
  subtitle?: string
  children: React.ReactNode
}

function Section({ title, subtitle, children }: SectionProps) {
  return (
    <section className="px-4 py-3 border-b border-sep">
      <h2 className="text-[12px] font-semibold uppercase tracking-wide text-ink2 mb-3">{title}</h2>
      {subtitle && <p className="text-[13px] text-ink2 mb-2">{subtitle}</p>}
      {children}
    </section>
  )
}

export function SettingsScreen({ store, onClose }: { store: NotesStore; onClose: () => void }) {
  const { auth, signIn, signUp, resetPassword, changePassword, signOut } = useAuth()
  const { mode, setMode } = useTheme()

  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPassword2, setNewPassword2] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const clearMsg = () => { setError(null); setInfo(null) }

  const submitAuth = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    clearMsg()
    setBusy(true)
    try {
      if (authMode === 'reset') {
        await resetPassword(email.trim())
        setInfo('Письмо для восстановления пароля отправлено. Проверьте почту.')
        setAuthMode('signin')
      } else if (authMode === 'signin') {
        await signIn(email.trim(), password)
        setInfo(null)
      } else {
        const r = await signUp(email.trim(), password)
        if (r === 'confirm') setInfo('Мы отправили письмо для подтверждения. Подтвердите email и войдите.')
        else setInfo(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  const submitNewPassword = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    clearMsg()
    if (newPassword.length < 6) { setError('Пароль слишком короткий (минимум 6 символов)'); return }
    if (newPassword !== newPassword2) { setError('Пароли не совпадают'); return }
    setBusy(true)
    try {
      await changePassword(newPassword)
      setNewPassword('')
      setNewPassword2('')
      setInfo('Пароль успешно изменён')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось изменить пароль')
    } finally {
      setBusy(false)
    }
  }

  // Close on Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  const syncText = () => {
    if (store.status === 'syncing') return 'Синхронизация…'
    if (store.status === 'offline') return 'Нет сети'
    if (store.status === 'error') return 'Ошибка синхронизации'
    if (store.status === 'local') return 'Локально без аккаунта'
    return 'Синхронизировано'
  }

  const themeCls = (m: string) => `flex h-10 items-center gap-2 rounded-lg px-3 text-[15px] transition-colors active:bg-fill ${mode === m ? 'bg-fill text-accent' : 'text-ink hover:bg-fill'}`

  const inputCls = 'h-11 w-full rounded-lg border border-sep bg-bg px-3 text-[16px] outline-none placeholder:text-ink2/60 focus:border-accent'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="fade-in absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="sheet-in relative flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-bg shadow-2xl sm:rounded-2xl">
        <header className="flex items-center justify-between border-b border-sep px-4 py-3">
          <h2 className="text-[17px] font-semibold">Настройки</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-ink2 hover:bg-fill transition-colors" aria-label="Закрыть">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {auth.mode === 'local' ? (
            <>
              <Section title="Профиль" subtitle="Локальный режим без аккаунта">
                <form onSubmit={submitAuth} className="space-y-3">
                  <div className="overflow-hidden rounded-xl bg-card">
                    <label className="relative block">
                      <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink2" />
                      <input
                        type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required
                        value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
                        className={inputCls}
                      />
                    </label>
                    <div className="ml-4 border-t border-sep" />
                    <label className="relative block">
                      <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink2" />
                      <input
                        type="password" autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} required minLength={6}
                        value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль"
                        className={inputCls}
                      />
                    </label>
                  </div>
                  <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center rounded-xl bg-accent text-[17px] font-semibold text-on-accent transition-opacity active:opacity-70 disabled:opacity-60">
                    {busy && <Loader2 size={18} className="animate-spin" />}
                    {authMode === 'signin' ? 'Войти' : authMode === 'reset' ? 'Отправить письмо' : 'Создать аккаунт'}
                  </button>
                  <button type="button" onClick={() => setAuthMode('reset')} className="text-[14px] text-accent underline underline-offset-4">
                    Забыли пароль?
                  </button>
                  <button type="button" onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')} className="text-[14px] text-accent underline underline-offset-4">
                    {authMode === 'signin' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
                  </button>
                </form>
                {error && <p className="mt-2 text-center text-[13px] text-coral">{error}</p>}
                {info && <p className="mt-2 text-center text-[13px] text-ink2">{info}</p>}
              </Section>
              <p className="px-4 py-2 text-[12px] text-ink2">
                В локальном режиме заметки хранятся только на этом устройстве. Вход по почте перенесёт папки и заметки в облако Supabase.
              </p>
            </>
          ) : (
            <>
              <Section title="Профиль">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <Mail className="w-5 h-5 text-ink2" />
                    <p className="text-[15px] font-medium text-ink">Email</p>
                  </div>
                  <p className="truncate text-[17px] font-bold text-accent">{auth.mode === "cloud" ? auth.email : ""}</p>
                  <p className="mt-1 text-[13px] text-ink2">{syncText()}</p>
                </div>
                <form onSubmit={submitNewPassword} className="space-y-3 pt-3 border-t border-sep/50">
                  <div className="overflow-hidden rounded-xl bg-card">
                    <label className="relative block">
                      <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink2" />
                      <input
                        type="password" autoComplete="new-password" required minLength={6}
                        value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Новый пароль"
                        className={inputCls}
                      />
                    </label>
                    <div className="ml-4 border-t border-sep" />
                    <label className="relative block">
                      <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink2" />
                      <input
                        type="password" autoComplete="new-password" required minLength={6}
                        value={newPassword2} onChange={(e) => setNewPassword2(e.target.value)} placeholder="Повторите пароль"
                        className={inputCls}
                      />
                    </label>
                  </div>
                  <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center rounded-xl bg-card text-[17px] font-medium text-accent active:bg-fill transition-colors">
                    {busy ? <Loader2 size={18} className="animate-spin" /> : 'Сменить пароль'}
                  </button>
                </form>
                {error && <p className="mt-2 text-center text-[13px] text-coral">{error}</p>}
                {info && <p className="mt-2 text-center text-[13px] text-ink2">{info}</p>}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Вы уверены, что хотите выйти из аккаунта?')) {
                      void signOut()
                      onClose()
                    }
                  }}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-coral text-[17px] font-medium text-white transition-opacity active:opacity-40"
                >
                  <LogOut size={18} /> Выйти из аккаунта
                </button>
              </Section>
            </>
          )}

          <Section title="Тема оформления" subtitle="Светлая / Тёмная / Системная">
            <div className="space-y-1">
              <button type="button" onClick={() => setMode('light')} className={themeCls('light')}>
                <Sun size={16} /> Светлая
              </button>
              <button type="button" onClick={() => setMode('dark')} className={themeCls('dark')}>
                <Moon size={16} /> Тёмная
              </button>
              <button type="button" onClick={() => setMode('system')} className={themeCls('system')}>
                <Sun size={16} /> <Moon size={16} /> Системная
              </button>
            </div>
          </Section>

          <Section title="О приложении">
            <div className="flex items-center justify-between text-[15px] text-ink">
              <span>Версия</span>
              <span className="font-semibold">{APP_VERSION}</span>
            </div>
            <p className="mt-2 text-[12px] text-ink2">
              JustNotes — простые текстовые заметки в стиле Apple Notes.
            </p>
          </Section>
        </div>
      </div>
    </div>
  )
}
