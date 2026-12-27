import type { NotesStore } from '../lib/store'

export function ListScreen({ notes, onSelectNote }: { notes: NotesStore['notes']; onSelectNote: (id: string) => void }) {
  // Sort: pinned first, then by updatedAt descending
  const sorted = [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })

  return (
    <div className="space-y-2 p-3">
      {sorted.map((n) => (
        <button
          key={n.id}
          type="button"
          onClick={() => onSelectNote(n.id)}
          className={`w-full p-2 px-4 rounded-md transition-colors active:bg-fill ${
            n.deletedAt ? 'opacity-50' : ''
          }`}
        >
          <div className="flex items-start gap-2">
            <span className="text-[16px] font-medium text-ink truncate">{n.title || '(без названия)'}</span>
            {n.deletedAt && <span className="ml-auto text-xs text-coral">В корзине</span>}
          </div>
          <p className="text-[13px] text-ink2 line-clamp-1 truncate mt-1">
            {n.content.replace(/^- \[[ x]\] ?/, '').slice(0, 60)}{n.content.length > 60 ? '…' : ''}
          </p>
        </button>
      ))}
    </div>
  )
}