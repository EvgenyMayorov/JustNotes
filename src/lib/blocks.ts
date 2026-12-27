export type BlockType = 'p' | 'todo'

export interface Block {
  key: string
  type: BlockType
  text: string
  checked: boolean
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
        blocks.push(makeBlock('todo', m[2], m[1] === 'x'))
      } else if (line.startsWith('\\') && NEEDS_ESCAPE_RE.test(line.slice(1))) {
        blocks.push(makeBlock('p', line.slice(1)))
      } else {
        blocks.push(makeBlock('p', line))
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
      if (b.type === 'todo') return `- [${b.checked ? 'x' : ' '}] ${b.text}`
      return NEEDS_ESCAPE_RE.test(b.text) ? `\\${b.text}` : b.text
    })
    .join('\n')
}

export function isBlocksEmpty(blocks: Block[]): boolean {
  return blocks.every((b) => b.text.trim() === '')
}
