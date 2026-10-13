import { useEffect } from 'react'
import { X } from 'lucide-react'
import { clsx } from 'clsx'
import { useToastStore, type ToastVariant } from '@/stores/toast'

const styles: Record<ToastVariant, string> = {
  success: 'border-green-200 bg-green-100 text-green-800',
  error: 'border-red-200 bg-red-50 text-red-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-blue-200 bg-white text-blue-800',
}

export function ToastContainer() {
  const items = useToastStore((state) => state.items)
  const dismiss = useToastStore((state) => state.dismiss)

  useEffect(() => {
    const timers = items.map((item) => window.setTimeout(() => dismiss(item.id), 5000))
    return () => timers.forEach(window.clearTimeout)
  }, [dismiss, items])

  return (
    <div aria-label="Notificações" aria-live="polite" className="fixed right-4 top-4 z-[100] grid w-[min(24rem,calc(100vw-2rem))] gap-3">
      {items.map((item) => {
        return (
          <div
            className={clsx('flex items-start gap-3 rounded-lg border p-4', styles[item.variant])}
            key={item.id}
            role={item.variant === 'error' ? 'alert' : 'status'}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{item.title}</p>
              {item.description && <p className="mt-1 text-sm opacity-80">{item.description}</p>}
            </div>
            <button
              aria-label="Fechar notificação"
              className="rounded p-0.5 opacity-70 hover:bg-ink-100 hover:opacity-100"
              onClick={() => dismiss(item.id)}
              type="button"
            >
              <X aria-hidden="true" size={16} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
