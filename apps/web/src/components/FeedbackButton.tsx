import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { ApiError, api } from '@/lib/api'

type FeedbackCategory = 'SUGGESTION' | 'BUG' | 'PRAISE' | 'OTHER'

const categories: { value: FeedbackCategory; label: string }[] = [
  { value: 'SUGGESTION', label: 'Sugestão' },
  { value: 'BUG', label: 'Problema' },
  { value: 'PRAISE', label: 'Elogio' },
  { value: 'OTHER', label: 'Outro' },
]

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível enviar o feedback. Tente novamente.'
}

export function FeedbackButton() {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [category, setCategory] = useState<FeedbackCategory>('SUGGESTION')
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const feedbackMutation = useMutation({
    mutationFn: () => api('/api/feedback', {
      method: 'POST',
      body: {
        rating,
        category,
        comment: comment.trim() || null,
        pageRoute: window.location.pathname,
      },
    }),
    onSuccess: () => setSubmitted(true),
  })

  function close() {
    setOpen(false)
    setRating(0)
    setCategory('SUGGESTION')
    setComment('')
    setSubmitted(false)
    feedbackMutation.reset()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    feedbackMutation.mutate()
  }

  return (
    <>
      <Button aria-label="Enviar feedback ou avaliar a aplicação" className="px-3" onClick={() => setOpen(true)} variant="secondary">
        <MessageSquare aria-hidden="true" size={16} />
        <span className="hidden sm:inline">Avaliar</span>
      </Button>
      <Modal
        footer={submitted ? (
          <div className="flex justify-end"><Button onClick={close}>Fechar</Button></div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button onClick={close} variant="secondary">Cancelar</Button>
            <Button disabled={rating === 0 || feedbackMutation.isPending} form="feedback-form" type="submit">
              {feedbackMutation.isPending ? 'A enviar…' : 'Enviar feedback'}
            </Button>
          </div>
        )}
        onClose={close}
        open={open}
        title="Enviar feedback / Avaliar"
      >
        {submitted ? (
          <p aria-live="polite" className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            Obrigado pela sua avaliação. O feedback foi enviado à equipa da FacturaJá.
          </p>
        ) : (
          <form className="grid gap-4" id="feedback-form" onSubmit={submit}>
            <fieldset className="grid gap-2">
              <legend className="text-sm font-medium text-ink-700">Avaliação</legend>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label className="cursor-pointer rounded focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-600" key={value}>
                    <input
                      checked={rating === value}
                      className="peer sr-only"
                      name="rating"
                      onChange={() => setRating(value)}
                      required={value === 1}
                      type="radio"
                      value={value}
                    />
                    <span aria-hidden="true" className={`px-1 text-2xl ${value <= rating ? 'text-brand-700' : 'text-ink-300'}`}>★</span>
                    <span className="sr-only">{value} {value === 1 ? 'estrela' : 'estrelas'}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Select label="Categoria" name="category" onChange={(event) => setCategory(event.target.value as FeedbackCategory)} value={category}>
              {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
            <Textarea label="Observações" maxLength={2000} name="comment" onChange={(event) => setComment(event.target.value)} placeholder="Partilhe uma sugestão, problema ou comentário." value={comment} />
            {feedbackMutation.error && <p aria-live="polite" className="text-sm text-danger">{errorMessage(feedbackMutation.error)}</p>}
          </form>
        )}
      </Modal>
    </>
  )
}
