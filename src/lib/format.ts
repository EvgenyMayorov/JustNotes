export function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function pluralNotes(n: number): string {
  const a = n % 100
  const b = n % 10
  if (a > 10 && a < 15) return `${n} заметок`
  if (b === 1) return `${n} заметка`
  if (b >= 2 && b <= 4) return `${n} заметки`
  return `${n} заметок`
}

const timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const weekdayFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' })
const shortFmt = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
const longFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Дата для списка заметок: время / «Вчера» / день недели / дата. */
export function formatListDate(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000)
  if (days <= 0) return timeFmt.format(d)
  if (days === 1) return 'Вчера'
  if (days < 7) {
    const w = weekdayFmt.format(d)
    return w.charAt(0).toUpperCase() + w.slice(1)
  }
  return shortFmt.format(d)
}
/** Полная дата для верхней части редактора. */
export function formatFullDate(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return `${longFmt.format(d)} в ${timeFmt.format(d)}`
}



/** Краткое превью текста заметки: первая непустая строка без маркеров списка.
 * Если первая непустая строка совпадает с заголовком (title), она пропускается,
 * показывается следующая строка; если после заголовка есть ещё строки, к первой
 * добавляется "...". Если после заголовка нет текста — возвращается пустая строка. */
export function noteSnippet(content: string, title?: string): string {
  const lines: string[] = []
  for (const raw of content.split('\n')) {
    const line = raw
      .replace(/^- \[[ x]\] ?/, '')
      .replace(/^\\(?=- \[[ x]\]|\\)/, '')
      .trim()
    if (line) lines.push(line)
  }
  // Пропускаем первую непустую строку, если она совпадает с заголовком
  let start = 0
  if (title !== undefined && lines.length > 0 && lines[0] === title) {
    start = 1
  }
  const rest = lines.slice(start)
  // Если после заголовка нет текста — возвращаем пустую строку
  if (rest.length === 0) {
    return ''
  }
  // Если после первой строки есть ещё строки, добавляем "..."
  if (rest.length > 1) {
    return rest[0] + '...'
  }
  return rest[0]
}
