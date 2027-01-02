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
  const lastFocusedBlockRef = useRef<string | null>(null)
  const cursorPosRef = useRef<number | null>(null)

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
    const el = e.target
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0
    let v = el.value
    // Программная автозаглавная первая буква для заголовка заметки
    const m = v.match(/^\s*([a-zA-Zа-яё])/)
    if (m) {
      const idx = (m.index ?? 0) + m[1].length - 1
      v = v.slice(0, idx) + m[1].toUpperCase() + v.slice(idx + 1)
    }
    setTitle(v)
    titleRef.current = v
    el.setSelectionRange(start, end)
    scheduleSave()
  }

  const setBlockText = (key: string, text: string) => {
    const next = blocksRef.current.map((b) => (b.key === key ? { ...b, text } : b))
    setBlocks(next)
    scheduleSave()
  }

  const onBlockTextChange = useCallback(
    (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = e.target
      const start = el.selectionStart ?? 0
      const end = el.selectionEnd ?? 0
      let v = el.value
      cursorPosRef.current = start
      lastFocusedBlockRef.current = key

      const block = blocksRef.current.find((b) => b.key === key)
      const isFirstBlock = blocksRef.current[0]?.key === key
      const wasEmpty = block ? block.text === '' : false

      // Программная автозаглавная первая буква: первый блок заметки или пустой блок/пункт списка
      if (isFirstBlock || wasEmpty) {
        const m = v.match(/^\s*([a-zA-Zа-яё])/)
        if (m) {
          const idx = (m.index ?? 0) + m[1].length - 1
          v = v.slice(0, idx) + m[1].toUpperCase() + v.slice(idx + 1)
        }
      }

      setBlockText(key, v)
      el.setSelectionRange(start, end)
    },
    [setBlockText],
  )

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
    const blocks = blocksRef.current
    const targetKey = lastFocusedBlockRef.current
    const cursorPos = cursorPosRef.current ?? 0

    const nb = makeBlock('todo', '')
    let next: Block[]

    if (targetKey) {
      const idx = blocks.findIndex((b) => b.key === targetKey)
      if (idx >= 0) {
        const target = blocks[idx]
        // Курсор в середине текстового блока — разбиваем текст по позиции курсора
        if (target.type === 'p' && cursorPos > 0 && cursorPos < target.text.length) {
          const before = target.text.slice(0, cursorPos)
          const after = target.text.slice(cursorPos)
          const afterBlock = makeBlock('p', after)
          next = [
            ...blocks.slice(0, idx),
            { ...target, text: before },
            nb,
            afterBlock,
            ...blocks.slice(idx + 1),
          ]
        } else {
          // Вставляем новый пункт чеклиста сразу после активного блока
          next = [
            ...blocks.slice(0, idx + 1),
            nb,
            ...blocks.slice(idx + 1),
          ]
        }
      } else {
        next = [...blocks, nb]
      }
    } else {
      // Курсор не был установлен ни в одном блоке — добавляем в самый конец заметки
      const list = [...blocks]
      while (list.length > 1 && list[list.length - 1].type === 'p' && list[list.length - 1].text === '') {
        list.pop()
      }
      if (list.length === 1 && list[0].type === 'p' && list[0].text === '') list.pop()
      next = [...list, nb]
    }

    setBlocks(next)
    blocksRef.current = next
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
      <header className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1 px-2 py-2 pr-3 bg-transparent md:flex-nowrap md:px-4">
        <div className="relative flex shrink-0 items-center gap-0.5 md:gap-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink2 transition-colors hover:text-accent active:bg-fill md:h-10 md:w-auto md:gap-2 md:px-2 md:text-[15px]"
              aria-label="Назад"
              title="Назад"
            >
              <ChevronLeft size={20} />
              <span className="hidden md:inline">Назад</span>
            </button>
          )}
          <button
            type="button"
            onClick={addChecklist}
            title="Добавить чек-лист"
            aria-label="Добавить чек-лист"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-coral transition-colors active:bg-fill md:h-10 md:w-10"
          >
            <ListChecks size={20} />
          </button>
          <button
            type="button"
            onClick={() => setShowAaMenu((v) => !v)}
            title="Стиль текста"
            aria-label="Стиль текста"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg px-1 text-[15px] font-semibold text-coral transition-colors active:bg-fill md:h-10 md:w-10"
          >
            Aa
          </button>
          <div className="relative flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setShowSpacingMenu((v) => !v)}
              title="Межстрочный отступ (1–10 мм)"
              aria-label="Межстрочный отступ (1–10 мм)"
              className="flex h-9 shrink-0 items-center gap-1 rounded-lg bg-card px-1.5 text-[12px] font-medium text-ink shadow-sm transition-colors active:bg-fill md:h-10"
            >
              <ArrowUpDown size={15} className="text-ink2" />
              <span className="tabular-nums">{lineSpacing} мм</span>
            </button>
            {showSpacingMenu && (
              <div
                className="absolute left-0 top-full mt-1 z-50 w-28 rounded-xl border border-sep bg-card shadow-lg p-1 overflow-hidden"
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
            <div className="absolute left-0 top-full mt-1 z-50 w-40 rounded-xl border border-sep bg-card shadow-lg p-1 overflow-hidden">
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
        <div className="relative flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-1.5 gap-y-1 md:flex-nowrap">
          <button
            type="button"
            onClick={pinNote}
            title={note?.isPinned ? 'Открепить' : 'Закрепить'}
            aria-label="Закрепить/Открепить"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card transition-colors active:opacity-40 md:h-10 md:w-10 ${note?.isPinned ? 'text-accent' : 'text-ink'}`}
          >
            <Pin size={20} className={note?.isPinned ? 'text-accent' : ''} />
          </button>
          <button
            type="button"
            onClick={trashIt}
            title="Удалить заметку"
            aria-label="Удалить заметку"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-coral transition-opacity active:opacity-40 md:h-10 md:w-10"
          >
            <FileX size={20} />
          </button>
          <span
            className="w-full whitespace-nowrap text-right text-[11px] text-ink2 md:w-auto md:text-left md:pr-3"
            title={note ? formatFullDate(note.updatedAt) : undefined}
          >
            {note ? formatFullDate(note.updatedAt) : ''}
          </span>
        </div>
      </header>
      {note?.isDeleted && (
        <div className="px-4 py-2 bg-[#FDECEA] text-sm text-[#FF3B30]">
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
              autoCapitalize="sentences"
              type="text"
              value={title}
              onChange={onTitleChange}
              onFocus={(e) => {
                lastFocusedBlockRef.current = blocks.length > 0 ? blocks[0].key : null
                cursorPosRef.current = e.target.selectionStart ?? 0
              }}
              placeholder="Заголовок"
              className="w-full bg-transparent outline-none text-[20px] font-semibold leading-[26px] resize-none placeholder:text-ink2/40 pt-0 mb-3"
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
                      autoCapitalize="sentences"
                      type="text"
                      value={b.text}
                      onChange={onBlockTextChange(b.key)}
                      onFocus={(e) => {
                        lastFocusedBlockRef.current = b.key
                        cursorPosRef.current = (e.target as HTMLInputElement).selectionStart ?? 0
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); onTodoEnter(b) }
                        else if (e.key === 'Backspace' && b.text === '') { e.preventDefault(); onTodoEmptyBackspace(b) }
                      }}
                      data-block-key={b.key}
                      className={`flex-1 bg-transparent outline-none text-[17px] transition-all duration-300 ${b.checked ? 'line-through opacity-50 text-ink' : 'text-ink'}`}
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
                    autoCapitalize="sentences"
                    type="text"
                    value={b.text}
                    onChange={onBlockTextChange(b.key)}
                    onFocus={(e) => {
                      lastFocusedBlockRef.current = b.key
                      cursorPosRef.current = (e.target as HTMLInputElement).selectionStart ?? 0
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); onParaEnter(b) }
                      else if (e.key === 'Backspace' && b.text === '') { e.preventDefault(); onParaEmptyBackspace(b) }
                    }}
                    data-block-key={b.key}
                    className="w-full bg-transparent outline-none text-[17px] text-ink break-words"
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