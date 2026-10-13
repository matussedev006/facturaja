import { clsx } from 'clsx'
import type { HTMLAttributes } from 'react'

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  lines?: number
}

export function Skeleton({ lines = 1, className, ...props }: SkeletonProps) {
  return (
    <div aria-busy="true" aria-label="A carregar" className={clsx('grid gap-3', className)} {...props}>
      {Array.from({ length: Math.max(1, lines) }, (_, index) => (
        <div
          className={clsx('h-4 animate-pulse rounded-md bg-ink-200', index === lines - 1 && lines > 1 && 'w-2/3')}
          key={index}
        />
      ))}
    </div>
  )
}
