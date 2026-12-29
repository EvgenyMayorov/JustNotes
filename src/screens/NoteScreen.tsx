import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpDown, ChevronLeft, FileX, ListChecks, Pin } from 'lucide-react'
import { Checkbox } from '../components/Checkbox'
import { makeBlock, parseContent, serializeBody, type Block, type BlockStyle } from '../lib/blocks'
import { LINE_SPACING_MAX_MM, LINE_SPACING_MIN_MM, useLineSpacing } from '../lib/lineSpacing'
import { formatFullDate } from '../lib/format'
import type { Note } from '../lib/types'
import type { NotesStore } from '../lib/store'

const AUTOSAVE_MS = 400

/** Варианты межстрочного отступа в редакторе: от 1 мм до 10 мм с шагом 1 мм. */
const SPACING_MM_OPTIONS: number[] = Array.from(
  { length: LINE_SPACING_MAX_MM - LINE_SPACING_MIN_MM + 1 },
  (_, i) => LINE_SPACING_MIN_MM + i,
)

interface Props {
  note: Note | null
  store: NotesStore
  autoFocus?: boolean
  onBack?: () => void
}

export function NoteScreen({ note, store, autoFocus = false, onBack }: Props) {
  const [title, setTitle] = useState('')
  const [blocks, setBlocks] = useState<Block[]>([makeBlock('p', '')])
  const [showAaMenu, setShowAaMenu] = useState(false)
  const [lineSpacing, setLineSpacing] = useLineSpacing()
  const [showSpacingMenu, setShowSpacingMenu] = useState(false)

  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const titleRef = useRef('')
  const blocksRef = useRef<Block[]>([makeBlock('p', '')])
  blocksRef.current = blocks
  const timerRef = useRef<number | null>(null)
  const noteIdRef = useRef<string | null>(null)
  const inputsRef = useRef(new Map<string, HTMLInputElement | HTMLTextAreaElement>())
  const focusKeyRef = useRef<string | null>(null)

  const save = useCallback(() => {
    const id = noteIdRef.current
    if (!id) return
    const cur = store.notes.find((n) => n.id === id)
    if (!cur) return
    const t = titleRef.current
    const c = serializeBody(blocksRef.current)
    if (cur.title !== t || cur.content !== c) store.updateNoteText(id, t, c)
  }, [store])

  const scheduleSave = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      save()
    }, AUTOSAVE_MS)
  }, [save])
  const onTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value
    setTitle(v)
    titleRef.current = v
    scheduleSave()
  }

  const setBlockText = (key: string, text: string) => {
    const next = blocksRef.current.map((b) => (b.key === key ? { ...b, text } : b))
    setBlocks(next)
    scheduleSave()
  }

  const toggleTodo = (key: string) => {
    const next = blocksRef.current.map((b) => (b.key === key ? { ...b, checked: !b.checked } : b))
    setBlocks(next)
    scheduleSave()
  }

  const applyStyle = (style: BlockStyle) => {
    if (!note) return
    const el = document.activeElement as HTMLElement | null
    let targetKey: string | null = null
    if (el && el.dataset.blockKey) targetKey = el.dataset.blockKey
    const next = blocksRef.current.map((b) =>
      targetKey && b.key === targetKey ? { ...b, style } : b
    )
    setBlocks(next)
    blocksRef.current = next
    setShowAaMenu(false)
    scheduleSave()
  }

  const addChecklist = () => {
    const list = [...blocksRef.current]
    while (list.length > 1 && list[list.length - 1].type === 'p' && list[list.length - 1].text === '') {
      list.pop()
    }
    if (list.length === 1 && list[0].type === 'p' && list[0].text === '') list.pop()
    const nb = makeBlock('todo', '')
    const idx = list.findIndex((b) => b.key === nb.key)
    const next = [...list.slice(0, idx + 1), nb, ...list.slice(idx + 1)]
    setBlocks(next)
    focusKeyRef.current = nb.key
    scheduleSave()
  }

  const onTodoEnter = (block: Block) => {
    if (block.text.trim() === '') {
      const next = blocksRef.current.map((b) => (b.key === block.key ? { ...b, type: 'p' as const, checked: false } : b))
      setBlocks(next)
      scheduleSave()
    } else {
      const nb = makeBlock('todo', '')
      const idx = blocksRef.current.findIndex((b) => b.key === block.key)
      const next = [...blocksRef.current.slice(0, idx + 1), nb, ...blocksRef.current.slice(idx + 1)]
      setBlocks(next)
      focusKeyRef.current = nb.key
      scheduleSave()
    }
  }

  const onTodoEmptyBackspace = (block: Block) => {
    const next = blocksRef.current.map((b) => (b.key === block.key ? { ...b, type: 'p' as const, checked: false } : b))
    setBlocks(next)
    scheduleSave()
  }

  const onParaEnter = (block: Block) => {
    const nb = makeBlock('p', '')
    const idx = blocksRef.current.findIndex((b) => b.key === block.key)
    const next = [...blocksRef.current.slice(0, idx + 1), nb, ...blocksRef.current.slice(idx + 1)]
    setBlocks(next)
    focusKeyRef.current = nb.key
    scheduleSave()
  }

  const onParaEmptyBackspace = (block: Block) => {
    const list = blocksRef.current
    const idx = list.findIndex((b) => b.key === block.key)
    if (idx <= 0) {
      if (list.length > 1) {
        const prev = list[list.length - 2]
        setBlocks(list.slice(1))
        focusKeyRef.current = prev.key
      }
      return
    }
    const prev = list[idx - 1]
    const next = list.filter((b) => b.key !== block.key)
    setBlocks(next)
    focusKeyRef.current = prev.key
    scheduleSave()
  }

  const pinNote = () => {
    if (!note) return
    store.togglePin(note.id)
  }

  const trashIt = () => {
    if (!note) return
    store.trashNote(note.id)
  }

  const restoreNote = () => {
    if (!note) return
    store.restoreNote(note.id)
  }

  const removeForever = () => {
    if (!note) return
    store.deleteNoteForever(note.id)
  }

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (note) {
      const b = parseContent(note.title ?? '', note.content)
      setTitle(note.title)
      titleRef.current = note.title
      blocksRef.current = b
      setBlocks(b)
      noteIdRef.current = note.id
      if (autoFocus) {
        window.setTimeout(() => titleInputRef.current?.focus(), 0)
      }
    } else {
      noteIdRef.current = null
      setTitle('')
      titleRef.current = ''
      const empty: Block[] = [makeBlock('p', '')]
      blocksRef.current = empty
      setBlocks(empty)
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [note?.id])

  useEffect(() => {
    const key = focusKeyRef.current
    if (!key) return
    focusKeyRef.current = null
    const el = inputsRef.current.get(key)
    if (el) {
      el.focus()
      const pos = el.value.length
      try { el.setSelectionRange(pos, pos) } catch {}
    }
  }, [blocks])
  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between px-4 py-2 bg-transparent">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 items-center gap-2 rounded-lg px-2 text-[17px] text-ink2 hover:text-accent transition-colors"
              aria-label="Назад"
            >
              <ChevronLeft size={20} />
              <span>Назад</span>
            </button>
          )}
          <button
            type="button"
            onClick={addChecklist}
            title="Добавить чек-лист"
            aria-label="Добавить чек-лист"
            className="flex h-10 items-center gap-2 rounded-lg px-2 text-[15px] text-coral active:bg-fill"
          >
            <ListChecks size={20} />
          </button>
          <button
            type="button"
            onClick={() => setShowAaMenu((v) => !v)}
            title="Стиль текста"
            aria-label="Стиль текста"
            className="flex h-10 items-center gap-2 rounded-lg px-2 text-[15px] text-coral active:bg-fill"
          >
            Aa
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSpacingMenu(v => !v)}
              title="Межстрочный отступ"
              aria-label="Межстрочный отступ"
              className="flex h-10 items-center gap-1.5 rounded-lg px-2 text-[13px] text-coral active:bg-fill"
            >
              <ArrowUpDown size={16} className="text-ink" />
              <span className="text-[11px]">{lineSpacing} мм</span>
            </button>
            {showSpacingMenu && (
              <div
                className="absolute right-0 top-12 z-50 w-28 rounded-xl border border-sep bg-card shadow-lg p-1 overflow-hidden"
                style={{ maxHeight: '200px', overflowY: 'auto' }}
              >
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-ink2">1–10 мм</div>
                {SPACING_MM_OPTIONS.map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => {
                      setLineSpacing(mm)
                      setShowSpacingMenu(false)
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-2 py-1 text-[11px] transition-colors hover:bg-fill/50 ${lineSpacing === mm ? 'font-semibold text-accent' : ''}`}
                  >
                    {mm} мм
                  </button>
                ))}
              </div>
            )}
          </div>
          {showAaMenu && (
            <div className="absolute right-0 top-12 z-50 w-40 rounded-xl border border-sep bg-card shadow-lg p-1 overflow-hidden">
              <button
                type="button"
                onClick={() => applyStyle('Title')}
                className="flex w-full items-center gap-3 px-3 py-2 text-[14px] text-ink hover:bg-fill/50 transition-colors"
              >
                Title
              </button>
              <button
                type="button"
                onClick={() => applyStyle('Heading')}
                className="flex w-full items-center gap-3 px-3 py-2 text-[14px] font-semibold text-ink hover:bg-fill/50 transition-colors"
              >
                Heading
              </button>
              <button
                type="button"
                onClick={() => applyStyle('Body')}
                className="flex w-full items-center gap-3 px-3 py-2 text-[14px] text-ink hover:bg-fill/50 transition-colors"
              >
                Body
              </button>
              <button
                type="button"
                onClick={() => applyStyle('Monospaced')}
                className="flex w-full items-center gap-3 px-3 py-2 text-[14px] font-mono text-ink hover:bg-fill/50 transition-colors"
              >
                Monospaced
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={pinNote}
            title={note?.isPinned ? 'Открепить' : 'Закрепить'}
            aria-label="Закрепить/Открепить"
            className={`flex h-10 w-10 items-center justify-center rounded-xl bg-card text-ink transition-colors active:opacity-40 ${note?.isPinned ? 'text-[#F59E0B]' : ''}`}
          >
            <Pin size={20} className={note?.isPinned ? 'text-[#F59E0B]' : ''} />
          </button>
          <button
            type="button"
            onClick={trashIt}
            title="Удалить заметку"
            aria-label="Удалить заметку"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-card text-coral transition-opacity active:opacity-40"
          >
            <FileX size={20} />
          </button>
          <span className="text-[11px] text-ink2 shrink-0 pr-3">{note ? formatFullDate(note.updatedAt) : ''}</span>
        </div>
      </header>
      {note?.isDeleted && (
        <div className="px-4 py-2 bg-red-50 text-sm text-coral">
          <span className="font-medium">Заметка в корзине.</span>
          <button type="button" onClick={restoreNote} className="ml-2 underline">Восстановить</button>
          <button type="button" onClick={removeForever} className="ml-2 underline">Удалить навсегда</button>
        </div>
      )}

      <section className="flex-1 overflow-y-auto p-2 pb-2 notebook-grid">
        {note ? (
          <>
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={onTitleChange}
              placeholder="Заголовок"
              className="w-full bg-transparent outline-none text-[28px] font-bold leading-[36px] resize-none placeholder:text-ink2/40 pt-0 mb-3"
            />
            {blocks.map((b) => {
              if (b.type === 'todo') {
                return (
                  <div
                    key={b.key}
                    className="flex items-start gap-2 rounded bg-transparent"
                    style={{ marginBottom: `${lineSpacing}mm` }}
                  >
                    <Checkbox checked={b.checked} onToggle={() => toggleTodo(b.key)} />
                    <input
                      ref={(el) => { if (el) inputsRef.current.set(b.key, el) }}
                      type="text"
                      value={b.text}
                      onChange={(e) => setBlockText(b.key, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); onTodoEnter(b) }
                        else if (e.key === 'Backspace' && b.text === '') { e.preventDefault(); onTodoEmptyBackspace(b) }
                      }}
                      data-block-key={b.key}
                      className={`flex-1 bg-transparent outline-none text-[16px] ${b.checked ? 'line-through text-ink2' : 'text-ink'}`}
                    />
                  </div>
                )
              }
              return (
                <div
                  key={b.key}
                  className="flex-1 rounded-md bg-transparent text-sm text-ink whitespace-pre-wrap break-words"
                  style={{ marginBottom: `${lineSpacing}mm` }}
                >
                  <input
                    ref={(el) => { if (el) inputsRef.current.set(b.key, el) }}
                    type="text"
                    value={b.text}
                    onChange={(e) => setBlockText(b.key, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); onParaEnter(b) }
                      else if (e.key === 'Backspace' && b.text === '') { e.preventDefault(); onParaEmptyBackspace(b) }
                    }}
                    data-block-key={b.key}
                    className="w-full bg-transparent outline-none text-[16px] text-ink break-words"
                  />
                </div>
              )
            })}
          </>
        ) : (
          <p className="text-[16px] text-center text-ink2">Выберите заметку для редактирования</p>
        )}
      </section>
    </div>
  )
}