import { clsx } from 'clsx'
import type { InputHTMLAttributes, ReactNode } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: ReactNode
}

export function Input({ label, error, hint, className, id, ...props }: InputProps) {
  const inputId = id ?? props.name
  return (
    <div className="grid gap-1.5">
      {label && <label className="text-sm font-medium text-ink-700" htmlFor={inputId}>{label}</label>}
      <input
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={clsx(
          'min-h-9 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100',
          error && 'border-danger focus:border-danger focus:ring-red-100',
          className,
        )}
        id={inputId}
        {...props}
      />
      {error && <span className="text-xs text-danger" id={`${inputId}-error`}>{error}</span>}
      {!error && hint && <span className="text-xs text-ink-500">{hint}</span>}
    </div>
  )
}
