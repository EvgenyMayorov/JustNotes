import { type SVGProps } from 'react'

type FolderIconProps = {
  size?: number
} & Omit<SVGProps<SVGSVGElement>, 'size' | 'width' | 'height'>

/**
 * Кастомная иконка папки в стиле Apple Notes / Finder.
 * Форма папки с выступающим верхним левым язычком (tab-folder).
 * Заливка Folder Yellow (#F5D773), тонкая обводка 1px Notes Orange (#F09A38),
 * светлый верхний внутренний блик #FAE8A0 для эффекта лёгкого 3D-объёма.
 */
export function FolderIcon({ size = 24, ...props }: FolderIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      {...props}
    >
      <path
        d="M2 4h8v4h12v14H4v-14h-2z"
        fill="rgb(var(--folder-yellow))"
        stroke="rgb(var(--accent))"
        strokeWidth="1"
        strokeLinejoin="round"
        className="shrink-0"
      />
      <path
        d="M3 5h6M5 9h16"
        stroke="rgb(var(--folder-glow))"
        strokeWidth="1"
        strokeLinecap="round"
        className="shrink-0"
      />
    </svg>
  )
}
