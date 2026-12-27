import { Check } from 'lucide-react'

/** Круглый чекбокс как в Apple Notes: серый кружок -> заливка жёлтым с белой галочкой. */
export function Checkbox({
  checked,
  onToggle,
  disabled = false,
}: {
  checked: boolean
  onToggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={checked ? 'Снять отметку' : 'Отметить выполненным'}
      disabled={disabled}
      // не отнимаем фокус у текстового поля — клавиатура остаётся открытой
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      className="flex h-6 w-8 shrink-0 items-center justify-start"
    >
      <span
        className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] transition-all duration-200 ${
          checked ? 'scale-100 border-accent bg-accent text-on-accent' : 'border-ink2/60 bg-transparent text-transparent'
        }`}
      >
        <Check
          size={14}
          strokeWidth={3.5}
          className={`transition-all duration-200 ${checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}
        />
      </span>
    </button>
  )
}
