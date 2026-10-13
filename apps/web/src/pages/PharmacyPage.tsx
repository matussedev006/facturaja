import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { ApiError, api } from '@/lib/api'
import { formatDate, formatQty } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface Product {
  id: string
  name: string
  barcode: string | null
}

interface Batch {
  id: string
  productId: string
  batchNumber: string
  quantity: string
  expiryDate: string
  product: { id: string; name: string }
}

interface BatchAlerts {
  thresholdDays: number
  count: number
  batches: Batch[]
}

interface BatchForm {
  productId: string
  batchNumber: string
  quantity: string
  expiryDate: string
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

const emptyBatch: BatchForm = { productId: '', batchNumber: '', quantity: '', expiryDate: '' }
const thresholds = [30, 60, 90] as const

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function daysUntilExpiry(expiryDate: string): number {
  const expiryDay = Date.parse(`${expiryDate.slice(0, 10)}T00:00:00Z`)
  const today = new Date()
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  return Math.ceil((expiryDay - todayUtc) / 86_400_000)
}

function expiryBadge(days: number): { label: string; variant: 'danger' | 'warning' | 'neutral' } {
  if (days < 0) return { label: 'Expirado', variant: 'danger' }
  if (days < 30) return { label: 'Menos de 30 dias', variant: 'danger' }
  if (days < 90) return { label: 'Menos de 90 dias', variant: 'warning' }
  return { label: 'Normal', variant: 'neutral' }
}

export function PharmacyPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [threshold, setThreshold] = useState<(typeof thresholds)[number]>(30)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<BatchForm>(emptyBatch)
  const [error, setError] = useState('')

  const batchesQuery = useQuery({
    queryKey: ['pharmacy', tenantId, 'expiring-alerts', threshold],
    queryFn: () => api<BatchAlerts>(`/api/pharmacy/expiring-alerts?days=${threshold}`),
  })
  const productsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'pharmacy-products'],
    queryFn: async () => {
      const firstPage = await api<PageResult<Product>>('/api/catalog/products?page=1&limit=100')
      if (firstPage.meta.totalPages <= 1) return firstPage.data
      const remainingPages = await Promise.all(
        Array.from({ length: firstPage.meta.totalPages - 1 }, (_, index) =>
          api<PageResult<Product>>(`/api/catalog/products?page=${index + 2}&limit=100`),
        ),
      )
      return [...firstPage.data, ...remainingPages.flatMap((result) => result.data)]
    },
    enabled: modalOpen,
  })

  const createBatchMutation = useMutation({
    mutationFn: () => api<Batch>('/api/pharmacy/batches', {
      method: 'POST',
      body: {
        productId: form.productId,
        batchNumber: form.batchNumber.trim(),
        quantity: form.quantity,
        expiryDate: form.expiryDate,
      },
    }),
    onSuccess: async () => {
      setModalOpen(false)
      setForm(emptyBatch)
      setError('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pharmacy', tenantId, 'expiring-alerts'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'products'] }),
      ])
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function submitBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    createBatchMutation.mutate()
  }

  const batches = batchesQuery.data?.batches ?? []
  const products = productsQuery.data ?? []

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={<Button onClick={() => { setForm(emptyBatch); setError(''); setModalOpen(true) }}><Plus aria-hidden="true" size={16} /> Novo lote</Button>}
        description="Acompanhe os lotes e a proximidade das respectivas validades."
        title="Lotes e validades"
      />
      <Card className="grid gap-4 p-4 sm:grid-cols-[minmax(12rem,20rem)_1fr] sm:items-end">
        <Select label="Alertas de validade" name="expiryThreshold" onChange={(event) => setThreshold(Number(event.target.value) as (typeof thresholds)[number])} value={threshold}>
          {thresholds.map((days) => <option key={days} value={days}>{days} dias</option>)}
        </Select>
        <p className="text-sm text-ink-500">A lista mostra lotes activos que vencem nos próximos {threshold} dias.</p>
      </Card>
      <Card className="grid gap-4 p-0 shadow-none">
        {batchesQuery.isPending ? <div className="p-5"><Skeleton lines={5} /></div> : batchesQuery.error ? (
          <div className="grid justify-items-center gap-3 p-5 text-center">
            <p className="text-sm text-danger">{errorMessage(batchesQuery.error)}</p>
            <Button onClick={() => void batchesQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : batches.length === 0 ? (
          <EmptyState description={`Não há lotes activos a vencer nos próximos ${threshold} dias.`} title="Sem alertas de validade" />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
              <h2 className="font-semibold text-ink-900">Alertas de validade</h2>
              <Badge variant="warning">{batchesQuery.data?.count ?? 0} lotes</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead>N.º de lote</TableHead><TableHead className="text-right">Quantidade</TableHead><TableHead>Validade</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
              <TableBody>
                {batches.map((batch) => {
                  const badge = expiryBadge(daysUntilExpiry(batch.expiryDate))
                  return (
                    <TableRow key={batch.id}>
                      <TableCell className="font-medium text-ink-900">{batch.product.name}</TableCell>
                      <TableCell>{batch.batchNumber}</TableCell>
                      <TableCell className="text-right">{formatQty(batch.quantity)}</TableCell>
                      <TableCell>{formatDate(batch.expiryDate)}</TableCell>
                      <TableCell><Badge variant={badge.variant}>{badge.label}</Badge></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <p className="px-5 pb-5 text-xs text-ink-500">A API não disponibiliza uma listagem geral de lotes; lotes expirados ou fora do período seleccionado não são devolvidos por este endpoint.</p>
          </>
        )}
      </Card>

      <Modal
        footer={<div className="flex justify-end gap-2"><Button onClick={() => setModalOpen(false)} variant="secondary">Cancelar</Button><Button disabled={createBatchMutation.isPending || !products.length} form="batch-form" type="submit">{createBatchMutation.isPending ? 'A guardar…' : 'Criar lote'}</Button></div>}
        onClose={() => setModalOpen(false)}
        open={modalOpen}
        title="Novo lote"
      >
        <form className="grid gap-4" id="batch-form" onSubmit={submitBatch}>
          {productsQuery.isPending ? <Skeleton lines={2} /> : productsQuery.error ? (
            <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(productsQuery.error)}</p><Button onClick={() => void productsQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
          ) : products.length ? (
            <Select label="Produto" name="productId" onChange={(event) => setForm((current) => ({ ...current, productId: event.target.value }))} required value={form.productId}>
              <option value="">Seleccione um produto</option>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}{product.barcode ? ` · ${product.barcode}` : ''}</option>)}
            </Select>
          ) : <p className="text-sm text-warning">Não existem produtos activos para associar ao lote.</p>}
          <Input label="Número de lote" name="batchNumber" onChange={(event) => setForm((current) => ({ ...current, batchNumber: event.target.value }))} required value={form.batchNumber} />
          <Input label="Quantidade" min="0.001" name="quantity" onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} required step="0.001" type="number" value={form.quantity} />
          <Input label="Data de validade" name="expiryDate" onChange={(event) => setForm((current) => ({ ...current, expiryDate: event.target.value }))} required type="date" value={form.expiryDate} />
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>
    </div>
  )
}
