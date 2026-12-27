import { useMemo } from 'react'
import { Checkbox } from '../components/Checkbox'
import { parseContent } from '../lib/blocks'
import type { Note } from '../lib/types'
import type { NotesStore } from '../lib/store'

export function NoteScreen({ note, store }: { note: Note | null; store: NotesStore }) {
  // Parse note into blocks (first block is the title, rest are body)
  const blocks = useMemo(() => (note ? parseContent(note.title, note.content) : []), [note])

  // Toggle a checklist item's checked state
  const toggleTodo = (key: string) => {
    if (!note) return
    const updatedBlocks = blocks.map((b) => (b.key === key ? { ...b, checked: !b.checked } : b))
    // Serialize updated blocks back to content (body only)
    const newContent = updatedBlocks
      .slice(1)
      .map((b) => {
        if (b.type === 'todo') return `- [${b.checked ? 'x' : ' '}] ${b.text}`
        return b.text
      })
      .join('\n')
    store.updateNoteText(note.id, note.title, newContent)
  }

  if (!note) {
    return (
      <div className="flex flex-col overflow-hidden">
        <h2 className="text-[20px] font-bold mb-4">Редактор заметки</h2>
        <div className="flex-1 flex items-center justify-center p-8 text-center text-ink2">
          <p>Выберите заметку</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden">
      <h2 className="text-[20px] font-bold mb-4">Редактор заметки</h2>

      {/* Blocks: first is title (editable input), rest are body */}
      {blocks.map((b, i) => {
        if (i === 0 && b.type === 'p') {
          return (
            <input
              key={b.key}
              type="text"
              value={b.text}
              onChange={(e) => store.updateNoteText(note.id, e.target.value, note.content)}
              placeholder="Заголовок"
              className="w-full bg-transparent outline-none text-[20px] font-semibold resize-none placeholder:text-ink2/40 py-1 pr-4"
            />
          )
        }
        if (b.type === 'todo') {
          return (
            <div key={b.key} className="flex items-start gap-2 p-2 rounded border border-sep/50 bg-fill/50">
              <Checkbox checked={b.checked} onToggle={() => toggleTodo(b.key)} />
              <span className={`text-[16px] ${b.checked ? 'line-through text-ink2' : 'text-ink'}`}>
                {b.text}
              </span>
            </div>
          )
        }
        return (
          <div key={b.key} className="flex-1 rounded-md p-2 bg-fill text-sm text-ink whitespace-pre-wrap break-words">
            {b.text}
          </div>
        )
      })}

      {/* Action buttons */}
      <div className="flex justify-end gap-2 mt-4 pt-2 border-t border-sep">
        <button
          type="button"
          onClick={() => store.togglePin(note.id)}
          className="flex h-10 w-24 items-center justify-center rounded-xl bg-card text-ink transition-opacity active:opacity-40"
        >
          Закрепить/Раззакрепить
        </button>
        <button
          type="button"
          onClick={() => store.trashNote(note.id)}
          className="flex h-10 w-24 items-center justify-center rounded-xl bg-card text-coral transition-opacity active:opacity-40"
        >
          В корзину
        </button>
      </div>
    </div>
  )
}