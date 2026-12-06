import { useEffect, useRef, type ReactNode } from 'react'

// Bộ điều khiển tự vẽ dùng chung, thay cho select/number/checkbox mặc định của trình duyệt.

export function Sheet({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#0f2a20]/55 backdrop-blur-[3px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className={`sheet-panel max-h-[88dvh] w-full overflow-y-auto rounded-t-[30px] bg-[#f8faf6] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 text-[#173e2f] shadow-2xl outline-none sm:rounded-[30px] sm:pt-5 ${wide ? 'sm:max-w-[640px]' : 'sm:max-w-[440px]'}`}
      >
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-[#d5ddd4] sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 place-items-center rounded-full bg-[#eaf0e9] text-[#4c6156] transition hover:bg-[#dfe8de]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  dark = false,
  label,
}: {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  unit?: string
  dark?: boolean
  label?: string
}) {
  const clamp = (next: number) => Math.max(min, Math.min(max, next))
  const btn = `grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl font-bold transition active:scale-95 disabled:opacity-30 ${dark ? 'bg-white/12 text-white hover:bg-white/20' : 'bg-white text-[#174d38] shadow-sm hover:bg-[#f3f7f2]'}`
  return (
    <div className={`flex items-center gap-2 rounded-2xl p-1.5 ${dark ? 'bg-white/8' : 'bg-[#eaf0e9]'}`}>
      <button type="button" aria-label={`Giảm ${label ?? ''}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className={btn}>
        −
      </button>
      <label className="flex min-w-0 flex-1 flex-col items-center">
        {label && <span className={`text-[9px] font-bold uppercase tracking-[.14em] ${dark ? 'text-white/50' : 'text-[#7c8b82]'}`}>{label}</span>}
        <span className="flex items-baseline gap-1">
          <input
            inputMode="numeric"
            value={value}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '')
              if (digits) onChange(clamp(Number(digits)))
            }}
            aria-label={label}
            className={`w-14 bg-transparent text-center text-2xl font-bold tabular-nums outline-none ${dark ? 'text-white' : 'text-[#173e2f]'}`}
          />
          {unit && <span className={`text-xs font-semibold ${dark ? 'text-white/55' : 'text-[#7c8b82]'}`}>{unit}</span>}
        </span>
      </label>
      <button type="button" aria-label={`Tăng ${label ?? ''}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className={btn}>
        +
      </button>
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-[0_2px_10px_rgba(23,62,47,.04)] transition hover:bg-[#fbfdfa]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[#173e2f]">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-4 text-[#7c8b82]">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-[#174d38]' : 'bg-[#d5ddd4]'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  dark = false,
}: {
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
  dark?: boolean
}) {
  return (
    <div
      className={`grid gap-1 rounded-2xl p-1 ${dark ? 'bg-white/8' : 'bg-[#e6ede5]'}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="tablist"
    >
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`truncate rounded-xl px-2 py-2 text-xs font-bold transition ${
            value === key
              ? dark
                ? 'bg-white text-[#174d38] shadow-sm'
                : 'bg-white text-[#174d38] shadow-sm'
              : dark
                ? 'text-white/65 hover:text-white'
                : 'text-[#6f8277] hover:text-[#174d38]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export type Choice<T extends string> = { value: T; label: string; hint?: string; color?: string; icon?: ReactNode }

export function ChoiceList<T extends string>({
  options,
  value,
  onPick,
}: {
  options: Choice<T>[]
  value: T | null
  onPick: (value: T) => void
}) {
  return (
    <div className="space-y-2" role="listbox">
      {options.map((option) => {
        const on = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => onPick(option.value)}
            className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition ${on ? 'bg-[#174d38] text-white' : 'bg-white text-[#173e2f] hover:bg-[#f3f7f2]'}`}
          >
            {option.icon ?? (option.color && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: option.color }} />)}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{option.label}</span>
              {option.hint && <span className={`block text-[11px] ${on ? 'text-white/65' : 'text-[#7c8b82]'}`}>{option.hint}</span>}
            </span>
            {on && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 4 4L19 6" />
              </svg>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  type = 'text',
  multiline = false,
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  type?: string
  multiline?: boolean
}) {
  const cls =
    'mt-1.5 w-full rounded-2xl border border-[#dfe7df] bg-white px-4 text-sm text-[#173e2f] outline-none transition placeholder:text-[#a1ada6] focus:border-[#4f8068] focus:ring-4 focus:ring-[#e5efe5]'
  return (
    <label className="block text-xs font-semibold text-[#557163]">
      {label}
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} rows={3} className={`${cls} resize-none py-3`} />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} className={`${cls} h-12`} />
      )}
    </label>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[24px] bg-white p-4 shadow-[0_8px_24px_rgba(23,62,47,.06)] ${className}`}>{children}</div>
}

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#174d38] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#1d5c43] active:scale-[.98] disabled:opacity-50'
export const btnSoft =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-[#eaf0e9] px-4 py-3 text-sm font-bold text-[#315140] transition hover:bg-[#dfe8de] active:scale-[.98] disabled:opacity-50'
