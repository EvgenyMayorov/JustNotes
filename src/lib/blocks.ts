export type BlockType = 'p' | 'todo'
export type BlockStyle = 'Title' | 'Heading' | 'Body' | 'Monospaced'

export interface Block {
  key: string
  type: BlockType
  text: string
  checked: boolean
  /** Стиль строки: Title / Heading / Body / Monospaced (сохраняется в контенте). */
  style?: BlockStyle
}

let counter = 0
export const newKey = (): string => `b${++counter}`

export function makeBlock(type: BlockType = 'p', text = '', checked = false): Block {
  return { key: newKey(), type, text, checked }
}

const TODO_RE = /^- \[([ x])\] ?(.*)$/
const NEEDS_ESCAPE_RE = /^(- \[[ x]\]|\\)/

/**
 * Разбирает заметку в блоки. Первый блок — всегда заголовок (абзац),
 * остальные — тело: обычные абзацы и пункты списка с чекбоксами.
 */
export function parseContent(title: string, content: string): Block[] {
  const blocks: Block[] = [makeBlock('p', title)]
  if (content !== '') {
    for (const line of content.split('\n')) {
      const m = TODO_RE.exec(line)
      if (m) {
        const { text, style } = detectStyle(m[2])
        blocks.push({ ...makeBlock('todo', text, m[1] === 'x'), style })
      } else if (line.startsWith('\\') && NEEDS_ESCAPE_RE.test(line.slice(1))) {
        const { text, style } = detectStyle(line.slice(1))
        blocks.push({ ...makeBlock('p', text), style })
      } else {
        const { text, style } = detectStyle(line)
        blocks.push({ ...makeBlock('p', text), style })
      }
    }
  }
  const last = blocks[blocks.length - 1]
  if (blocks.length === 1 || last.type !== 'p' || last.text !== '') {
    blocks.push(makeBlock('p'))
  }
  return blocks
}

/** Сериализует тело заметки (без заголовка), отбрасывая пустые абзацы в конце. */
export function serializeBody(blocks: Block[]): string {
  const body = blocks.slice(1)
  while (body.length > 0) {
    const last = body[body.length - 1]
    if (last.type === 'p' && last.text === '') body.pop()
    else break
  }
  return body
    .map((b) => {
      if (b.type === 'todo') return `- [${b.checked ? 'x' : ' '}] ${stylePrefix(b.style)}${b.text}`
      return stylePrefix(b.style) + (NEEDS_ESCAPE_RE.test(b.text) ? `\\${b.text}` : b.text)
    })
    .join('\n')
}


function stylePrefix(style?: BlockStyle): string {
  if (style === 'Heading') return 'H '
  if (style === 'Monospaced') return 'M '
  return ''
}

function detectStyle(text: string): { text: string; style?: BlockStyle } {
  if (text.startsWith('H ')) return { text: text.slice(2), style: 'Heading' }
  if (text.startsWith('M ')) return { text: text.slice(2), style: 'Monospaced' }
  return { text, style: 'Body' }
}

export function isBlocksEmpty(blocks: Block[]): boolean {
  return blocks.every((b) => b.text.trim() === '')
}
