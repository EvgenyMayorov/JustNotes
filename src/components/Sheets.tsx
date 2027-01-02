import { useEffect, useRef, useState, type ReactNode } from 'react'

export interface SheetAction {
  label: string
  icon?: ReactNode
  destructive?: boolean
  onSelect: () => void
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
}

/** Нижнее меню действий в стиле iOS (action sheet). */
export function ActionSheet({
  title,
  actions,
  onClose,
}: {
  title?: string
  actions: SheetAction[]
  onClose: () => void
}) {
  useEscape(onClose)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fade-in absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="sheet-in relative w-full max-w-md px-2 pb-safe">
        <div className="mb-2 overflow-hidden rounded-2xl bg-card/95 backdrop-blur-xl">
          {title && (
            <div className="truncate border-b border-sep px-4 py-3 text-center text-[13px] font-medium text-ink2">
              {title}
            </div>
          )}
          {actions.map((a, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                onClose()
                a.onSelect()
              }}
              className={`flex h-14 w-full items-center justify-between gap-3 px-5 text-[18px] transition-colors active:bg-fill ${
                i > 0 ? 'border-t border-sep' : ''
              } ${a.destructive ? 'text-coral' : 'text-accent'}`}
            >
              <span className="truncate">{a.label}</span>
              {a.icon}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mb-2 h-14 w-full rounded-2xl bg-card text-[18px] font-semibold text-accent transition-colors active:bg-fill"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}

/** Модальное окно с полем ввода (например, «Новая папка»). */
export function TextPromptModal({
  title,
  message,
  placeholder,
  confirmLabel,
  onSubmit,
  onClose,
}: {
  title: string
  message?: string
  placeholder?: string
  confirmLabel: string
  onSubmit: (value: string) => void
  onClose: () => void
}) {
  const [value, setValue] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEscape(onClose)
  useEffect(() => {
    input.current?.focus()
  }, [])

  const ok = value.trim().length > 0
  const submit = () => {
    if (!ok) return
    onSubmit(value.trim())
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div className="fade-in absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="pop-in relative w-full max-w-[300px] overflow-hidden rounded-2xl bg-card text-center shadow-2xl">
        <div className="px-5 pb-4 pt-5">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          {message && <p className="mt-1 text-[13px] text-ink2">{message}</p>}
          <input
            ref={input}
            autoCapitalize="sentences"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
            }}
            placeholder={placeholder}
            maxLength={60}
            className="mt-4 h-10 w-full rounded-lg border border-sep bg-bg px-3 text-[16px] outline-none placeholder:text-ink2/60 focus:border-accent"
          />
        </div>
        <div className="grid grid-cols-2 border-t border-sep">
          <button type="button" onClick={onClose} className="h-12 text-[17px] text-accent active:bg-fill">
            Отмена
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!ok}
            className="h-12 border-l border-sep text-[17px] font-semibold text-accent active:bg-fill disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
