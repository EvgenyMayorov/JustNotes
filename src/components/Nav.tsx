import { useState, type ReactNode, type UIEvent } from 'react'
import { ChevronLeft } from 'lucide-react'

export function NavButton({
  onClick,
  children,
  label,
  strong = false,
}: {
  onClick: () => void
  children: ReactNode
  label?: string
  strong?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex h-11 min-w-11 items-center justify-center px-2 text-[17px] text-accent transition-opacity active:opacity-40 ${
        strong ? 'font-semibold' : ''
      }`}
    >
      {children}
    </button>
  )
}

/** Кнопка «Назад» в стиле iOS: жёлтая стрелка + подпись. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Назад: ${label}`}
      className="flex h-11 max-w-[60vw] items-center pr-2 text-[17px] text-accent transition-opacity active:opacity-40"
    >
      <ChevronLeft size={30} strokeWidth={2.5} className="-ml-1 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )
}

interface ScreenProps {
  title: string
  /** Large Title как в iOS: большой заголовок, который сворачивается в шапку при прокрутке. */
  large?: boolean
  left?: ReactNode
  right?: ReactNode
  bottom?: ReactNode
  /** Добавить отступ под абсолютную нижнюю панель. */
  bottomPad?: boolean
  children: ReactNode
}

export function Screen({ title, large = true, left, right, bottom, bottomPad, children }: ScreenProps) {
  const [scrolled, setScrolled] = useState(false)
  const pad = bottomPad ?? !!bottom

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const s = e.currentTarget.scrollTop > (large ? 34 : 2)
    setScrolled((prev) => (prev === s ? prev : s))
  }

  return (
    <div className="relative flex h-full flex-col bg-bg">
      <header
        className={`z-10 shrink-0 border-b bg-bg/85 pl-safe pr-safe pt-safe backdrop-blur-xl transition-colors duration-200 ${
          scrolled ? 'border-sep' : 'border-transparent'
        }`}
      >
        <div className="relative flex h-11 items-center justify-between px-2">
          <div className="flex min-w-0 items-center">{left}</div>
          <div
            className={`pointer-events-none absolute inset-x-24 truncate text-center text-[17px] font-semibold transition-opacity duration-200 ${
              scrolled || !large ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {title}
          </div>
          <div className="flex items-center">{right}</div>
        </div>
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain pl-safe pr-safe" onScroll={onScroll}>
        {large && <h1 className="px-4 pb-4 pt-2 text-[34px] font-extrabold leading-tight tracking-[-0.4px] text-ink">{title}</h1>}
        <div className={pad ? 'pb-28' : 'pb-8'}>{children}</div>
      </div>

      {bottom}
    </div>
  )
}

/** Полупрозрачная нижняя панель (backdrop-blur) поверх списка. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 border-t border-sep/70 bg-bg/70 pb-safe pl-safe pr-safe backdrop-blur-xl">
      <div className="relative flex h-12 items-center justify-between px-3">{children}</div>
    </div>
  )
}
