import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** Долгое нажатие (touch/pen) и правый клик (mouse) — для меню действий. */
export function useLongPress(onLong: () => void, ms = 500) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    start.current = null
  }

  return {
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') return
        fired.current = false
        start.current = { x: e.clientX, y: e.clientY }
        timer.current = window.setTimeout(() => {
          fired.current = true
          timer.current = null
          onLong()
        }, ms)
      },
      onPointerMove: (e: PointerEvent) => {
        const s = start.current
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) clear()
      },
      onPointerUp: clear,
      onPointerCancel: clear,
      onPointerLeave: clear,
      onContextMenu: (e: MouseEvent) => {
        e.preventDefault()
        clear()
        fired.current = true
        onLong()
      },
    },
    /** true, если клик нужно проигнорировать, так как сработало долгое нажатие. */
    consumeFired: () => {
      const f = fired.current
      fired.current = false
      return f
    },
  }
}
