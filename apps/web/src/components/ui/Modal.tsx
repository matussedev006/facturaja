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
      className="fixed inset-0 z-50 grid place-items-center bg-ink-900/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="w-full max-w-lg rounded-lg border border-ink-200 bg-white"
        role="dialog"
      >
        <header className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-ink-900" id="modal-title">{title}</h2>
          <Button aria-label="Fechar janela" className="h-9 min-h-9 w-9 p-0" onClick={onClose} variant="ghost">
            <X aria-hidden="true" size={16} />
          </Button>
        </header>
        <div className="p-5">{children}</div>
        {footer && <footer className="border-t border-ink-200 px-5 py-4">{footer}</footer>}
      </section>
    </div>,
    document.body,
  )
}
