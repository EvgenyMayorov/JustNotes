import { useState, type FormEvent } from 'react'
import { Loader2, Lock, Mail } from 'lucide-react'
import { useAuth } from '../lib/auth'

export function AuthScreen() {
  const { cloudAvailable, signIn, signUp, resetPassword, enterLocal } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
      } else if (mode === 'reset') {
        await resetPassword(email.trim())
        setInfo('Письмо для восстановления пароля отправлено. Проверьте почту.')
      } else {
        const r = await signUp(email.trim(), password)
        if (r === 'confirm') {
          setInfo('Мы отправили письмо для подтверждения. Подтвердите email и войдите.')
          setMode('signin')
          setPassword('')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  const fieldCls =
    'h-12 w-full bg-transparent pl-11 pr-4 text-[17px] outline-none placeholder:text-ink2/60'

  return (
    <div className="no-scrollbar h-full overflow-y-auto bg-bg pb-safe pl-safe pr-safe pt-safe">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center px-6 py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <img
            src="./logo.png"
            alt="JustNotes"
            width={128}
            height={128}
            className="h-32 w-32 rounded-[28px] shadow-lg shadow-black/10"
          />
          <h1 className="mt-6 text-[32px] font-bold tracking-tight">JustNotes</h1>
          <p className="mt-1 text-[15px] text-ink2">Простые заметки, всегда под рукой</p>
        </div>

        {cloudAvailable ? (
          <form onSubmit={submit} className="space-y-4">
            <div className="overflow-hidden rounded-xl bg-card">
              <label className="relative block">
                <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink2" />
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className={fieldCls}
                />
              </label>
              {mode !== 'reset' && (
                <>
                  <div className="ml-4 border-t border-sep" />
                  <label className="relative block">
                    <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink2" />
                    <input
                      type="password"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Пароль"
                      className={fieldCls}
                    />
                  </label>
                </>
              )}
            </div>

            {error && <p className="px-1 text-center text-[14px] text-coral">{error}</p>}
            {info && <p className="px-1 text-center text-[14px] text-ink2">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[17px] font-semibold text-on-accent transition-opacity active:opacity-70 disabled:opacity-60"
            >
              {busy && <Loader2 size={18} className="animate-spin" />}
              {mode === 'signin' ? 'Войти' : mode === 'signup' ? 'Создать аккаунт' : 'Отправить письмо'}
            </button>

            {mode === 'signin' && (
              <button
                type="button"
                onClick={() => {
                  setMode('reset')
                  setError(null)
                  setInfo(null)
                }}
                className="block w-full text-center text-[15px] text-accent active:opacity-60"
              >
                Забыли пароль?
              </button>
            )}

            {mode !== 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin')
                  setError(null)
                  setInfo(null)
                }}
                className="block w-full text-center text-[15px] text-accent active:opacity-60"
              >
                {mode === 'signin' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
              </button>
            )}

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setError(null)
                  setInfo(null)
                }}
                className="block w-full text-center text-[15px] text-accent active:opacity-60"
              >
                Вернуться ко входу
              </button>
            )}

            <div className="flex items-center gap-3 py-1 text-[13px] text-ink2">
              <span className="h-px flex-1 bg-sep" />
              или
              <span className="h-px flex-1 bg-sep" />
            </div>
          </form>
        ) : (
          <p className="mb-4 rounded-xl bg-card px-4 py-3 text-center text-[14px] text-ink2">
            Облачная синхронизация не настроена (нет ключей Supabase), доступен локальный режим.
          </p>
        )}

        <button
          type="button"
          onClick={enterLocal}
          className="h-12 w-full rounded-xl bg-card text-[17px] font-medium text-ink transition-opacity active:opacity-60"
        >
          Локально без аккаунта
        </button>
        <p className="mt-3 px-2 text-center text-[12px] text-ink2">
          В локальном режиме заметки хранятся только на этом устройстве.
        </p>
      </div>
    </div>
  )
}

/** Экран ввода нового пароля при переходе по ссылке из письма восстановления (PASSWORD_RECOVERY). */
export function RecoveryScreen() {
  const { changePassword, clearRecovery, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (password.length < 6) { setError('Пароль слишком короткий (минимум 6 символов)'); return }
    if (password !== password2) { setError('Пароли не совпадают'); return }
    setBusy(true)
    try {
      await changePassword(password)
      clearRecovery()
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось установить пароль')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto bg-bg pb-safe pl-safe pr-safe pt-safe">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center px-6 py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <img
            src="./logo.png"
            alt="JustNotes"
            width={128}
            height={128}
            className="h-32 w-32 rounded-[28px] shadow-lg shadow-black/10"
          />
          <h1 className="mt-6 text-[32px] font-bold tracking-tight">JustNotes</h1>
          <p className="mt-1 text-[15px] text-ink2">Восстановление пароля</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="overflow-hidden rounded-xl bg-card">
            <label className="relative block">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink2" />
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Новый пароль"
                className="h-12 w-full bg-transparent pl-11 pr-4 text-[17px] outline-none placeholder:text-ink2/60"
              />
            </label>
            <div className="ml-4 border-t border-sep" />
            <label className="relative block">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink2" />
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                placeholder="Повторите пароль"
                className="h-12 w-full bg-transparent pl-11 pr-4 text-[17px] outline-none placeholder:text-ink2/60"
              />
            </label>
          </div>

          {error && <p className="px-1 text-center text-[14px] text-coral">{error}</p>}
          {done && <p className="px-1 text-center text-[14px] text-ink2">Пароль обновлён. Войдите в приложение.</p>}

          <button
            type="submit"
            disabled={busy || done}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[17px] font-semibold text-on-accent transition-opacity active:opacity-70 disabled:opacity-60"
          >
            {busy && <Loader2 size={18} className="animate-spin" />}
            {done ? 'Готово' : 'Установить пароль'}
          </button>

          <button
            type="button"
            onClick={() => void signOut()}
            className="block w-full text-center text-[14px] text-ink2 underline underline-offset-4"
          >
            Назад к входу
          </button>
        </form>
      </div>
    </div>
  )
}
