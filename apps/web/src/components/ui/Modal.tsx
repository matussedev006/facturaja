import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from './Button'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

export function Modal({ open, title, onClose, children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-900/50 p-2 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="flex max-h-[90vh] max-h-[90dvh] w-full max-w-[calc(100vw-1rem)] flex-col rounded-lg border border-ink-200 bg-white sm:max-w-lg md:max-w-xl"
        role="dialog"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-200 px-4 py-3 sm:px-5 sm:py-4">
          <h2 className="min-w-0 break-words text-lg font-semibold text-ink-900" id="modal-title">{title}</h2>
          <Button aria-label="Fechar janela" className="h-9 min-h-9 w-9 p-0" onClick={onClose} variant="ghost">
            <X aria-hidden="true" size={16} />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
        {footer && <footer className="shrink-0 border-t border-ink-200 px-4 py-3 sm:px-5 sm:py-4">{footer}</footer>}
      </section>
    </div>,
    document.body,
  )
}
