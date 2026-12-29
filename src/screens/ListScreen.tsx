import type { Note } from '../lib/types'
import type { SortMode } from '../lib/sort'
import { noteSnippet, formatListDate } from '../lib/format'

type CardProps = {
  note: Note
  selectedId: string | null
  onSelectNote: (id: string) => void
  onRestore?: (id: string) => void
  onDeleteForever?: (id: string) => void
}

function Card({ note, selectedId, onSelectNote, onRestore, onDeleteForever }: CardProps) {
  const isSelected = selectedId === note.id
  const isPinned = note.isPinned

  return (
    <div className="bg-white rounded-xl border border-black/5 px-4 py-3 space-y-2">
      <div className="flex items-start gap-3">
        {isPinned && <span className="mt-0.5 text-accent" aria-label="Закреплённая">★</span>}
        <div className="min-w-0 flex-1">
          <span
            className={`block truncate text-[16px] ${isPinned ? 'font-semibold' : 'font-medium'} ${isSelected ? 'text-accent' : 'text-ink'}`}
          >
            {note.title || '(без названия)'}
          </span>
          {note.content ? (
            <span className="mt-0.5 block truncate text-[13px] text-ink2">{noteSnippet(note.content)}</span>
          ) : null}
        </div>
        <span className="shrink-0 text-[12px] text-ink2">{formatListDate(note.updatedAt)}</span>
      </div>
      <button
        type="button"
        onClick={() => onSelectNote(note.id)}
        className={`w-full rounded-lg px-3 py-2 text-left transition-colors active:bg-fill ${isSelected ? 'bg-fill' : 'bg-transparent'} ${
          note.isDeleted ? 'underline underline-offset-2 active:opacity-40' : ''
        }`}
      >
        <div className="flex items-start gap-2">
          {isPinned && <span className="mt-0.5 text-accent" aria-label="Закреплённая">★</span>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-medium text-ink">
              {note.title || '(без названия)'}
            </span>
            {note.content ? (
              <span className="mt-0.5 block truncate text-[13px] text-ink2">{noteSnippet(note.content)}</span>
            ) : null}
          </span>
          <span className="shrink-0 text-[12px] text-ink2">{formatListDate(note.updatedAt)}</span>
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
  // Сортировка: закреплённые первыми, затем по выбранному режиму
  const sorted = [...notes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    if (sort === 'title') return (a.title || '').localeCompare(b.title || '', 'ru')
    if (sort === 'created') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })

  if (sorted.length === 0) {
    return <p className="px-4 py-6 text-center text-[14px] text-ink2">Заметок нет</p>
  }

  return (
    <div className="space-y-2 p-2">
      {sorted.map((n) => (
        <Card
          key={n.id}
          note={n}
          selectedId={selectedId ?? null}
          onSelectNote={onSelectNote}
          onRestore={onRestore}
          onDeleteForever={onDeleteForever}
        />
      ))}
    </div>
  )
}
