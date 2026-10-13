import { clsx } from 'clsx'
import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  fullWidth?: boolean
}

const variants: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-600',
  secondary: 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50',
  ghost: 'border-transparent bg-transparent text-ink-600 hover:bg-ink-100',
  danger: 'border-danger-bg bg-danger-bg text-danger hover:bg-danger-bg',
}

export function Button({
  variant = 'primary',
  fullWidth = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        fullWidth && 'w-full',
        className,
      )}
      type={type}
      {...props}
    />
  )
}
