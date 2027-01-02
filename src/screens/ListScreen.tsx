import { useMemo, useState } from 'react'
import { Pin } from 'lucide-react'
import type { Note } from '../lib/types'
import type { SortMode } from '../lib/sort'
import { noteSnippet, formatListDate } from '../lib/format'

/** Хэштег #слово: латиница, кириллица, цифры. */
const TAG_RE = /#[\p{L}\p{N}]+/gu

type CardProps = {
  note: Note
  selectedId: string | null
  onSelectNote: (id: string) => void
  onRestore?: (id: string) => void
  onDeleteForever?: (id: string) => void
  /** Показать карточку в стиле закреплённой заметки (фон Cream Surface 1 + булавка). */
  isPinned?: boolean
}

function Card({ note, selectedId, onSelectNote, onRestore, onDeleteForever, isPinned = false }: CardProps) {
  const isSelected = selectedId === note.id

  return (
    <div className={`rounded-xl border border-sep px-4 py-3 space-y-2 ${isPinned ? 'bg-card' : 'bg-bg'}`}>
      <button
        type="button"
        onClick={() => onSelectNote(note.id)}
        className={`w-full rounded-lg px-3 py-2 text-left transition-colors active:bg-fill transition-transform duration-150 active:scale-[0.99] ${isSelected ? 'bg-fill' : 'bg-transparent'} ${
          note.isDeleted ? 'underline underline-offset-2 active:opacity-40' : ''
        }`}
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
              onClick={() => onRestore(note.id)}
              className="text-accent underline underline-offset-2 active:opacity-40"
            >
              Восстановить
            </button>
          )}
          {onDeleteForever && (
            <button
              type="button"
              onClick={() => onDeleteForever(note.id)}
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
  selectedId,
  onSelectNote,
  onRestore,
  onDeleteForever,
  sort = 'updated',
}: {
  notes: Note[]
  selectedId?: string | null
  onSelectNote: (id: string) => void
  /** Восстановить удалённую заметку (доступно в «Корзине»). */
  onRestore?: (id: string) => void
  /** Удалить удалённую заметку навсегда (доступно в «Корзине»). */
  onDeleteForever?: (id: string) => void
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

  if (sorted.length === 0) {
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
      {pinned.length > 0 && (
        <>
          <h2 className="px-4 mt-2 mb-1 text-[13px] font-semibold uppercase tracking-wider text-ink2">
            Закреплённые
          </h2>
          {pinned.map((n) => (
            <Card
              key={n.id}
              note={n}
              selectedId={selectedId ?? null}
              onSelectNote={onSelectNote}
              onRestore={onRestore}
              onDeleteForever={onDeleteForever}
              isPinned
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
            <Card
              key={n.id}
              note={n}
              selectedId={selectedId ?? null}
              onSelectNote={onSelectNote}
              onRestore={onRestore}
              onDeleteForever={onDeleteForever}
            />
          ))}
        </>
      )}
    </div>
  )
}
