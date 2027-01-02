import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pin, Trash2 } from 'lucide-react'
import type { Folder, Note } from '../lib/types'
import type { SortMode } from '../lib/sort'
import { noteSnippet, formatListDate } from '../lib/format'

/** Хэштег #слово: латиница, кириллица, цифры. */
const TAG_RE = /#[\p{L}\p{N}]+/gu

const SWIPE_THRESHOLD = 32
const SWIPE_OPEN = -76
const SWIPE_MAX_DRAG = -84

function SwipeableCard({
  note,
  selectedId,
  onSelectNote,
  onRestore,
  onDeleteForever,
  onTrash,
  isPinned = false,
  isTrash,
}: {
  note: Note
  selectedId: string | null
  onSelectNote: (id: string) => void
  onRestore?: (id: string) => void
  onDeleteForever?: (id: string) => void
  /** Переместить заметку в Корзину (свайп влево). */
  onTrash?: (id: string) => void
  isPinned?: boolean
  /** Если мы внутри «Корзины», нажатие на корзину удаляет навсегда с подтверждением. */
  isTrash?: boolean
}) {
  const isSelected = selectedId === note.id
  const [translateX, setTranslateX] = useState(0)
  const [isSwipedOpen, setIsSwipedOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  /* Рефы — синхронный доступ во время движения пальца/мыши, без задержек useState. */
  const startXRef = useRef(0)
  const startYRef = useRef(0)
  const isSwipingRef = useRef(false)
  const didSwipeRef = useRef(false)

  const closeSwipe = useCallback(() => {
    setTranslateX(0)
    setIsSwipedOpen(false)
  }, [])

  const handleMove = useCallback((clientX: number, clientY: number) => {
    const dx = clientX - startXRef.current
    const dy = clientY - startYRef.current

    if (!isSwipingRef.current) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        isSwipingRef.current = true
        didSwipeRef.current = false
      } else if (Math.abs(dy) > Math.abs(dx)) {
        /* Вертикальный скролл — не перехватываем жест. */
        return
      }
    }

    if (isSwipingRef.current) {
      const initialOffset = isSwipedOpen ? SWIPE_OPEN : 0
      let moveX = initialOffset + dx
      if (initialOffset === 0) {
        moveX = Math.min(0, Math.max(moveX, SWIPE_MAX_DRAG))
      } else {
        moveX = Math.max(SWIPE_MAX_DRAG, Math.min(moveX, 0))
      }
      setTranslateX(moveX)
    }
  }, [isSwipedOpen])

  const handleEnd = useCallback(() => {
    if (isSwipingRef.current) {
      if (translateX <= -SWIPE_THRESHOLD) {
        setTranslateX(SWIPE_OPEN)
        setIsSwipedOpen(true)
      } else {
        setTranslateX(0)
        setIsSwipedOpen(false)
      }
      didSwipeRef.current = true
    }
    isSwipingRef.current = false
    startXRef.current = 0
    startYRef.current = 0
    setIsDragging(false)
  }, [translateX])

  /* Последняя версия обработчиков для подписки на window (мышь на ПК). */
  const handlersRef = useRef({ handleMove, handleEnd })
  handlersRef.current = { handleMove, handleEnd }

  useEffect(() => {
    if (!isDragging) return
    const onMove = (e: MouseEvent) => handlersRef.current.handleMove(e.clientX, e.clientY)
    const onUp = () => handlersRef.current.handleEnd()
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp, { once: true })
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isDragging])

  const onTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    startXRef.current = touch.clientX
    startYRef.current = touch.clientY
    isSwipingRef.current = false
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    handleMove(touch.clientX, touch.clientY)
  }

  const onTouchEnd = () => {
    handleEnd()
  }

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    startXRef.current = e.clientX
    startYRef.current = e.clientY
    isSwipingRef.current = false
    setIsDragging(true)
  }

  const handleTrashClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    closeSwipe()
    if (!onTrash) return
    if (isTrash) {
      if (window.confirm(`Удалить заметку «${note.title || '(без названия)'}» навсегда?`)) {
        onTrash(note.id)
      }
    } else {
      onTrash(note.id)
    }
  }

  /* Видимость кнопки корзины: скрыта в покое, появляется пропорционально сдвигу влево. */
  const trashOpacity = Math.min(1, Math.abs(translateX) / Math.abs(SWIPE_OPEN))
  const isTrashHidden = translateX === 0 && !isSwipedOpen

  return (
    <div
      className={`relative rounded-xl border border-sep px-4 py-3 overflow-hidden select-none z-10 ${isPinned ? 'bg-[#FAF6E3]' : 'bg-[#FFFBED]'}`}
      style={{ touchAction: 'pan-y' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      onMouseDown={onMouseDown}
    >
      {/* Кнопка корзины под карточкой (z-0) — открывается при сдвиге влево. */}
      {onTrash && (
        <div
          className="absolute top-0 right-0 h-full z-0 flex items-center justify-center transition-opacity duration-200 ease-out"
          style={{
            width: '72px',
            opacity: trashOpacity,
            pointerEvents: isTrashHidden ? 'none' : 'auto',
          }}
        >
          <button
            type="button"
            onClick={handleTrashClick}
            className="flex h-full w-full items-center justify-center rounded-xl bg-[#FF3B30] text-white transition-colors active:bg-red-600"
            aria-label="Удалить заметку"
          >
            <Trash2
              size={20}
              style={{
                transform: `scale(${isTrashHidden ? 0.8 : trashOpacity})`,
                transition: 'transform 0.2s ease',
              }}
            />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          if (didSwipeRef.current) {
            didSwipeRef.current = false
            return
          }
          closeSwipe()
          onSelectNote(note.id)
        }}
        className={`relative z-10 w-full rounded-lg px-3 py-2 text-left transition-colors active:bg-fill transition-transform duration-150 active:scale-[0.99] ${isSelected ? 'bg-fill' : 'bg-transparent'} ${
          note.isDeleted ? 'underline underline-offset-2 active:opacity-40' : ''
        }`}
        style={{ transform: `translateX(${translateX}px)`, transition: isSwipedOpen || translateX !== 0 ? 'transform 0.2s ease' : 'transform 0.15s ease-out' }}
      >
        <div className="flex items-start gap-2">
          {isPinned && (
            <Pin size={11} className="mt-0.5 shrink-0 text-accent" aria-label="Закреплено" />
          )}
          <span className="min-w-0 flex-1">
            <span
              className={`block truncate text-[16px] font-semibold ${isSelected ? 'text-accent' : 'text-ink'}`}
            >
              {(note.title ?? '') || '(без названия)'}
            </span>
            <span className="mt-0.5 block truncate text-[14px] text-ink2">
              {noteSnippet(note.content, note.title ?? undefined) || 'Нет дополнительного текста'}
            </span>
          </span>
          <span className="shrink-0 text-[12px] text-ink2">{formatListDate(note.updatedAt ?? '')}</span>
        </div>
      </button>
      {note.isDeleted && (
        <div className="flex items-center gap-3 px-3 pb-2 text-[13px]">
          {onRestore && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); closeSwipe(); onRestore(note.id) }}
              className="text-accent underline underline-offset-2 active:opacity-40"
            >
              Восстановить
            </button>
          )}
          {onDeleteForever && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); closeSwipe(); onDeleteForever(note.id) }}
              className="text-coral underline underline-offset-2 active:opacity-40"
            >
              Удалить навсегда
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function ListScreen({
  notes,
  folders = [],
  selectedId,
  onSelectNote,
  onRestore,
  onDeleteForever,
  onTrash,
  isTrash = false,
  sort = 'updated',
}: {
  notes: Note[]
  /** Папки (включая удалённые, для раздела «Корзина»). */
  folders?: Folder[]
  selectedId?: string | null
  onSelectNote: (id: string) => void
  /** Восстановить удалённую заметку (доступно в «Корзине»). */
  onRestore?: (id: string) => void
  /** Удалить удалённую заметку навсегда (доступно в «Корзине»). */
  onDeleteForever?: (id: string) => void
  /** Переместить заметку в Корзину (свайп влево). */
  onTrash?: (id: string) => void
  /** Мы в разделе «Корзина». */
  isTrash?: boolean
  sort?: SortMode
}) {
  const [activeTag, setActiveTag] = useState<string | null>(null)

  // Уникальные хэштеги из текста активных заметок текущей папки (без дублей по регистру)
  const allTags = useMemo(() => {
    const map = new Map<string, string>()
    for (const n of notes) {
      if (n.isDeleted) continue
      const text = `${n.title ?? ''}\n${n.content ?? ''}`
      for (const m of text.matchAll(TAG_RE)) {
        const key = m[0].toLowerCase()
        if (!map.has(key)) map.set(key, m[0])
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'ru'))
  }, [notes])

  // Фильтрация по выбранному #тегу (повторный клик снимает фильтр)
  const filteredNotes = useMemo(() => {
    if (!activeTag) return notes
    const key = activeTag.toLowerCase()
    return notes.filter((n) => {
      const text = `${n.title ?? ''}\n${n.content ?? ''}`
      return [...text.matchAll(TAG_RE)].some((m) => m[0].toLowerCase() === key)
    })
  }, [notes, activeTag])

  // Сортировка: закреплённые первыми, затем по выбранному режиму
  const sorted = [...filteredNotes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    if (sort === 'title') return (a.title ?? '').localeCompare(b.title ?? '', 'ru')
    if (sort === 'created') return new Date(b.createdAt ?? '').getTime() - new Date(a.createdAt ?? '').getTime()
    return new Date(b.updatedAt ?? '').getTime() - new Date(a.updatedAt ?? '').getTime()
  })

  // Удалённые папки (для раздела «Корзина»)
  const deletedFolders = useMemo(
    () => folders.filter((f) => f.deletedAt),
    [folders],
  )

  if (sorted.length === 0 && deletedFolders.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-[14px] text-ink2">
        {activeTag ? `Заметок с тегом «#{activeTag}» нет` : 'Заметок нет'}
      </p>
    )
  }

  const pinned = sorted.filter((n) => n.isPinned)
  const unpinned = sorted.filter((n) => !n.isPinned)

  return (
    <div className="space-y-2 p-2">
      {allTags.length > 0 && (
        <div className="px-2 pb-1">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={activeTag === tag}
                onClick={() => setActiveTag((t) => (t === tag ? null : tag))}
                className={`flex h-8 shrink-0 items-center gap-1 px-3 rounded-full text-[14px] font-medium transition-colors duration-200 active:scale-95 ${
                  activeTag === tag ? 'bg-accent text-white' : 'bg-accent-tint text-accent'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Раздел «УДАЛЁННЫЕ ПАПКИ» внутри Корзины */}
      {isTrash && deletedFolders.length > 0 && (
        <>
          <h2 className="px-4 mt-4 mb-1 text-[13px] font-semibold uppercase tracking-wider text-ink2">
            УДАЛЁННЫЕ ПАПКИ
          </h2>
          <div className="space-y-2 px-2 pb-1">
            {deletedFolders.map((folder) => {
              const noteCount = notes.filter(
                (n) => n.folderId === folder.id && n.isDeleted,
              ).length
              return (
                <div key={folder.id} className="rounded-xl border border-sep bg-bg p-3">
                  <div className="flex items-start gap-3 mb-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-tint text-accent">
                      <span className="text-[18px]">📁</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="block truncate text-[16px] font-semibold text-ink">
                        {folder.name}
                      </div>
                      <div className="mt-0.5 block truncate text-[13px] text-ink2">
                        {noteCount} {noteCount === 1 ? 'заметка' : noteCount >= 2 && noteCount <= 4 ? 'заметки' : 'заметок'}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void (window as any)._restoreFolder?.(folder.id)
                      }}
                      className="flex-1 h-9 rounded-lg border border-accent bg-transparent px-3 text-[13px] font-medium text-accent transition-colors active:bg-accent/10"
                    >
                      Восстановить
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (
                          window.confirm(`Удалить папку «${folder.name}» и все её заметки навсегда?`)
                        ) {
                          void (window as any)._deleteFolderForever?.(folder.id)
                        }
                      }}
                      className="h-9 rounded-lg bg-[#FF3B30] px-3 text-[13px] font-medium text-white transition-colors active:bg-red-600"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {pinned.length > 0 && (
        <>
          <h2 className="px-4 mt-2 mb-1 text-[13px] font-semibold uppercase tracking-wider text-ink2">
            Закреплённые
          </h2>
          {pinned.map((n) => (
            <SwipeableCard
              key={n.id}
              note={n}
              selectedId={selectedId ?? null}
              onSelectNote={onSelectNote}
              onRestore={onRestore}
              onDeleteForever={onDeleteForever}
              onTrash={onTrash}
              isPinned
              isTrash={isTrash}
            />
          ))}
        </>
      )}
      {unpinned.length > 0 && (
        <>
          <h2 className="px-4 mt-2 mb-1 text-[13px] font-semibold uppercase tracking-wider text-ink2">
            Заметки
          </h2>
          {unpinned.map((n) => (
            <SwipeableCard
              key={n.id}
              note={n}
              selectedId={selectedId ?? null}
              onSelectNote={onSelectNote}
              onRestore={onRestore}
              onDeleteForever={onDeleteForever}
              onTrash={onTrash}
              isTrash={isTrash}
            />
          ))}
        </>
      )}
    </div>
  )
}
