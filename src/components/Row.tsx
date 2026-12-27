import { ChevronRight } from 'lucide-react'
import { type ReactNode } from 'react'
import { useLongPress } from '../lib/useLongPress'

export function Row({
  icon,
  label,
  count,
  onClick,
  onLong,
  notePreview,
}: {
  icon: ReactNode
  label: string
  count?: number
  onClick: () => void
  onLong?: () => void
  notePreview?: string
}) {
  const lp = useLongPress(() => onLong?.())
  return (
    <button
      type="button"
      {...(onLong ? lp.handlers : {})}
      onClick={() => {
        if (onLong && lp.consumeFired()) return
        onClick()
      }}
      className="flex w-full items-center pl-4 text-left transition-colors active:bg-fill"
    >
      <span className="flex w-8 shrink-0 items-center text-accent">{icon}</span>
      <span className="row-body flex min-h-[46px] min-w-0 flex-1 items-center border-b border-sep py-2 pr-3">
        <span className="flex-1 truncate text-[17px]">{label}</span>
        {notePreview !== undefined && <span className="mr-1 truncate text-[13px] text-ink2">{notePreview}</span>}
        {count !== undefined && <span className="mr-1 text-[17px] text-ink2">{count}</span>}
        <ChevronRight size={18} className="text-ink2/60" />
      </span>
    </button>
  )
}