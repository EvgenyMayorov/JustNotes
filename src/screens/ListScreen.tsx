import type { Note } from '../lib/types'
import type { SortMode } from '../lib/sort'
import { noteSnippet, formatListDate } from '../lib/format'

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a) === startOfDay(b)
}

function isToday(iso: string): boolean {
  return isSameDay(new Date(iso), new Date())
}

function Group({
  title,
  items,
  selectedId,
  onSelectNote,
  onRestore,
  onDeleteForever,
}: {
  title: string
  items: Note[]
  selectedId?: string | null
  onSelectNote: (id: string) => void
  onRestore?: (id: string) => void
  onDeleteForever?: (id: string) => void
}) {
  return (
    <div>
      <h3 className="px-3 pb-1 text-[13px] font-semibold uppercase tracking-wide text-ink2">{title}</h3>
      <div className="space-y-1">
        {items.map((n) => (
          <div
            key={n.id}
            className={`rounded-lg ${selectedId === n.id ? 'bg-fill' : ''}`}
          >
            <button
              type="button"
              onClick={() => onSelectNote(n.id)}
              className={`w-full rounded-lg px-3 py-2 text-left transition-colors active:bg-fill ${
                selectedId === n.id ? 'bg-fill' : 'bg-transparent'
              }`}
            >
              <div className="flex items-start gap-2">
                {n.isPinned ? (
                  <span className="mt-0.5 text-accent" aria-label="Закреплённая">★</span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[16px] ${n.isPinned ? 'font-semibold' : 'font-medium'} ${selectedId === n.id ? 'text-accent' : 'text-ink'}`}>
                    {n.title || '(без названия)'}
                  </span>
                  {n.content ? (
                    <span className="mt-0.5 block truncate text-[13px] text-ink2">
                      {noteSnippet(n.content)}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[12px] text-ink2">{formatListDate(n.updatedAt)}</span>
              </div>
            </button>
            {n.isDeleted && (
              <div className="flex items-center gap-3 px-3 pb-2 text-[13px]">
                {onRestore && (
                  <button
                    type="button"
                    onClick={() => onRestore(n.id)}
                    className="text-accent underline underline-offset-2 active:opacity-40"
                  >
                    Восстановить
                  </button>
                )}
                {onDeleteForever && (
                  <button
                    type="button"
                    onClick={() => onDeleteForever(n.id)}
                    className="text-coral underline underline-offset-2 active:opacity-40"
                  >
                    Удалить навсегда
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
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

  const pinned = sorted.filter((n) => n.isPinned)
  const rest = sorted.filter((n) => !n.isPinned)
  const today = rest.filter((n) => isToday(n.updatedAt))
  const earlier = rest.filter((n) => !isToday(n.updatedAt))

  if (sorted.length === 0) {
    return <p className="px-4 py-6 text-center text-[14px] text-ink2">Заметок нет</p>
  }

  return (
    <div className="space-y-1 p-2">
      {pinned.length > 0 && <Group title="Закреплённые" items={pinned} selectedId={selectedId} onSelectNote={onSelectNote} onRestore={onRestore} onDeleteForever={onDeleteForever} />}
      {today.length > 0 && <Group title="Сегодня" items={today} selectedId={selectedId} onSelectNote={onSelectNote} onRestore={onRestore} onDeleteForever={onDeleteForever} />}
      {earlier.length > 0 && <Group title="Ранее" items={earlier} selectedId={selectedId} onSelectNote={onSelectNote} onRestore={onRestore} onDeleteForever={onDeleteForever} />}
    </div>
  )
}
