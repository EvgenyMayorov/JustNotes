import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpDown, Check, ChevronRight, FolderMinus, FolderPen, FolderPlus } from 'lucide-react'
import type { SortMode } from '../lib/sort'
import { SORT_OPTIONS } from '../lib/sort'

/** Прямоугольник (в координатах окна) элемента, у которого открыто меню. */
export interface MenuAnchor {
  x: number
  y: number
  width: number
  height: number
}

export function anchorFromElement(el: HTMLElement): MenuAnchor {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

interface FolderMenuProps {
  anchor: MenuAnchor
  /** id пользовательской папки, если меню относится к ней (для «Переименовать» / «Удалить») */
  folderId?: string | null
  folderName?: string | null
  /** Текущий режим сортировки заметок */
  sort?: SortMode
  onSort?: (mode: SortMode) => void
  onRename?: (id: string) => void
  onDelete?: () => void
  onNewFolder: () => void
  onClose: () => void
}

/**
 * Выпадающее меню действий по кнопке «…» у папки (Apple Notes style).
 * Закрывается кликом вне или по Escape. Позиционируется рядом с триггером
 * и не выходит за границы экрана.
 */
export function FolderMenu({
  anchor,
  folderId,
  folderName,
  sort,
  onSort,
  onRename,
  onDelete,
  onNewFolder,
  onClose,
}: FolderMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const [sortOpen, setSortOpen] = useState(false)

  // Закрытие при клике вне меню или нажатии Escape
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // Позиционирование с учётом границ экрана
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    let left = anchor.x + anchor.width - w // по правому краю рядом с триггером
    let top = anchor.y + anchor.height + 6
    if (top + h > window.innerHeight - 8) {
      top = Math.max(8, anchor.y - h - 6)
    }
    if (left < 8) left = 8
    if (left + w > window.innerWidth - 8) left = Math.max(8, window.innerWidth - w - 8)
    setPos({ left, top })
  }, [anchor, sortOpen])

  const run = (fn: () => void) => () => {
    onClose()
    fn()
  }

  const itemCls = 'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-fill active:bg-fill'

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={folderName ? `Действия с папкой «${folderName}»` : 'Действия с папкой'}
      className="pop-in fixed z-[70] min-w-[230px] max-w-[280px] overflow-hidden rounded-xl border border-sep/80 bg-card py-1 shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
      style={{
        left: pos ? pos.left : -9999,
        top: pos ? pos.top : -9999,
        visibility: pos ? 'visible' : 'hidden',
      }}
    >
      {folderId && onRename && (
        <button type="button" role="menuitem" className={itemCls} onClick={run(() => onRename(folderId))}>
          <FolderPen size={17} className="shrink-0 text-ink2" />
          <span className="truncate text-ink">Переименовать папку</span>
        </button>
      )}
      {folderId && onDelete && (
        <button type="button" role="menuitem" className={`${itemCls} text-coral`} onClick={run(() => onDelete())}>
          <FolderMinus size={17} className="shrink-0" />
          <span className="truncate">Удалить папку</span>
        </button>
      )}
      {(folderId && (onRename || onDelete)) && <div className="my-1 border-t border-sep" />}
      <button type="button" role="menuitem" className={itemCls} onClick={run(onNewFolder)}>
        <FolderPlus size={17} className="shrink-0 text-ink2" />
        <span className="truncate text-ink">Новая папка</span>
      </button>
      <div className="my-1 border-t border-sep" />
      <div>
        <button
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={sortOpen}
          className={`${itemCls} justify-between`}
          onClick={() => setSortOpen((v) => !v)}
        >
          <span className="flex items-center gap-2.5">
            <ArrowUpDown size={17} className="shrink-0 text-ink2" />
            <span className="truncate text-ink">Сортировать</span>
          </span>
          <ChevronRight size={16} className={`shrink-0 text-ink2 transition-transform ${sortOpen ? 'rotate-90' : ''}`} />
        </button>
        {sortOpen && (
          <div className="pb-0.5">
            {SORT_OPTIONS.map((o) => (
              <button
                key={o.mode}
                type="button"
                role="menuitemradio"
                aria-checked={sort === o.mode}
                className={`${itemCls} pl-8 text-[13px]`}
                onClick={run(() => onSort?.(o.mode))}
              >
                <span className="flex-1 truncate text-ink">{o.label}</span>
                {sort === o.mode && <Check size={16} className="shrink-0 text-accent" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
