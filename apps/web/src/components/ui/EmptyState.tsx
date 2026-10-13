import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
      {icon && <div className="text-ink-400">{icon}</div>}
      <div className="grid gap-1">
        <h3 className="font-semibold text-ink-800">{title}</h3>
        {description && <p className="max-w-md text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}
