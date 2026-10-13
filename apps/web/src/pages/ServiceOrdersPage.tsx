import { useEffect, useState, type FormEvent } from 'react'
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
import { formatDate, formatMoney } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

type ServiceOrderStatus = 'PENDING' | 'IN_PROGRESS' | 'READY' | 'DELIVERED' | 'CANCELLED'

interface Customer {
  id: string
  name: string
  phone: string | null
}

interface ServiceOrder {
  id: string
  customerId: string
  title: string
  description: string | null
  totalAmount: string
  depositAmount: string
  status: ServiceOrderStatus
  deliveryDate: string | null
  createdAt: string
  customer: Customer
  user?: { id: string; name: string }
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface OrderForm {
  customerId: string
  title: string
  totalAmount: string
  depositAmount: string
  deliveryDate: string
}

const emptyOrder: OrderForm = { customerId: '', title: '', totalAmount: '', depositAmount: '0', deliveryDate: '' }
const statuses: ServiceOrderStatus[] = ['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED']
const statusLabels: Record<ServiceOrderStatus, string> = {
  PENDING: 'Pendente',
  IN_PROGRESS: 'Em produção',
  READY: 'Pronta',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelada',
}
const statusVariants: Record<ServiceOrderStatus, 'neutral' | 'success' | 'warning' | 'danger'> = {
  PENDING: 'neutral',
  IN_PROGRESS: 'warning',
  READY: 'success',
  DELIVERED: 'success',
  CANCELLED: 'danger',
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function subtractAmounts(total: string, deposit: string): string {
  const parseCents = (value: string): bigint => {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value)
    if (!match) throw new Error('A API devolveu um valor monetário inválido.')
    return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0') || '0')
  }
  const cents = parseCents(total) - parseCents(deposit)
  const absolute = cents < 0n ? -cents : cents
  return `${cents < 0n ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`
}

export function ServiceOrdersPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<OrderForm>(emptyOrder)
  const [customerSearch, setCustomerSearch] = useState('')
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedCustomerSearch(customerSearch.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [customerSearch])

  const ordersQuery = useQuery({
    queryKey: ['service-orders', tenantId, page, statusFilter],
    queryFn: () => api<PageResult<ServiceOrder>>(`/api/service-orders?page=${page}&limit=20${statusFilter ? `&status=${statusFilter}` : ''}`),
  })
  const customersQuery = useQuery({
    queryKey: ['customers', tenantId, 'service-orders', debouncedCustomerSearch],
    queryFn: () => api<PageResult<Customer>>(`/api/customers?page=1&limit=100${debouncedCustomerSearch ? `&search=${encodeURIComponent(debouncedCustomerSearch)}` : ''}`),
    enabled: modalOpen,
  })

  const createMutation = useMutation({
    mutationFn: () => api<ServiceOrder>('/api/service-orders', {
      method: 'POST',
      body: {
        customerId: form.customerId,
        title: form.title.trim(),
        totalAmount: form.totalAmount,
        depositAmount: form.depositAmount || '0',
        ...(form.deliveryDate ? { deliveryDate: form.deliveryDate } : {}),
      },
    }),
    onSuccess: async () => {
      setModalOpen(false)
      setForm(emptyOrder)
      setCustomerSearch('')
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['service-orders', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ServiceOrderStatus }) =>
      api<ServiceOrder>(`/api/service-orders/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: async () => {
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['service-orders', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    createMutation.mutate()
  }

  const orders = ordersQuery.data?.data ?? []
  const meta = ordersQuery.data?.meta

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={<Button onClick={() => { setForm(emptyOrder); setCustomerSearch(''); setError(''); setModalOpen(true) }}><Plus aria-hidden="true" size={16} /> Nova ordem</Button>}
        description="Acompanhe o trabalho, os sinais recebidos e os saldos em dívida."
        title="Ordens de serviço"
      />
      {error && !modalOpen && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
      <Card className="grid gap-4 p-4 sm:grid-cols-[minmax(15rem,24rem)_1fr] sm:items-end">
        <Select
          label="Filtrar por estado"
          name="statusFilter"
          onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}
          value={statusFilter}
        >
          <option value="">Todos os estados</option>
          {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </Select>
        {statusFilter && <Button onClick={() => { setStatusFilter(''); setPage(1) }} variant="secondary">Limpar filtro</Button>}
      </Card>

      <Card className="grid gap-4 p-0 shadow-none">
        {ordersQuery.isPending ? <div className="p-5"><Skeleton lines={5} /></div> : ordersQuery.error ? (
          <div className="grid justify-items-center gap-3 p-5 text-center">
            <p className="text-sm text-danger">{errorMessage(ordersQuery.error)}</p>
            <Button onClick={() => void ordersQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            action={<Button onClick={() => setModalOpen(true)}><Plus aria-hidden="true" size={16} /> Nova ordem</Button>}
            description={statusFilter ? 'Não existem ordens com este estado.' : 'Registe uma ordem para acompanhar o serviço e os pagamentos.'}
            title="Nenhuma ordem de serviço"
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ordem</TableHead><TableHead>Cliente</TableHead><TableHead>Entrega</TableHead>
                  <TableHead className="text-right">Total</TableHead><TableHead className="text-right">Sinal</TableHead>
                  <TableHead className="text-right">Saldo em dívida</TableHead><TableHead>Estado</TableHead><TableHead>Actualizar estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell><span className="font-medium text-ink-900">{order.title}</span>{order.user && <span className="block text-xs text-ink-500">Registada por {order.user.name}</span>}</TableCell>
                    <TableCell>{order.customer.name}{order.customer.phone && <span className="block text-xs text-ink-500">{order.customer.phone}</span>}</TableCell>
                    <TableCell>{formatDate(order.deliveryDate)}</TableCell>
                    <TableCell className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                    <TableCell className="text-right">{formatMoney(order.depositAmount)}</TableCell>
                    <TableCell className="text-right font-medium">{formatMoney(subtractAmounts(order.totalAmount, order.depositAmount))}</TableCell>
                    <TableCell><Badge variant={statusVariants[order.status]}>{statusLabels[order.status]}</Badge></TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Estado da ordem ${order.title}`}
                        className="min-w-36"
                        name={`status-${order.id}`}
                        onChange={(event) => statusMutation.mutate({ id: order.id, status: event.target.value as ServiceOrderStatus })}
                        value={order.status}
                      >
                        {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {meta && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3">
                <span className="text-sm text-ink-500">{meta.total} ordens · Página {meta.page} de {Math.max(1, meta.totalPages)}</span>
                <div className="flex gap-2">
                  <Button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} variant="secondary">Anterior</Button>
                  <Button disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} variant="secondary">Seguinte</Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Modal
        footer={<div className="flex justify-end gap-2"><Button onClick={() => setModalOpen(false)} variant="secondary">Cancelar</Button><Button disabled={createMutation.isPending} form="service-order-form" type="submit">{createMutation.isPending ? 'A guardar…' : 'Criar ordem'}</Button></div>}
        onClose={() => setModalOpen(false)}
        open={modalOpen}
        title="Nova ordem de serviço"
      >
        <form className="grid gap-4" id="service-order-form" onSubmit={submitOrder}>
          <Input aria-label="Pesquisar cliente" label="Pesquisar cliente" onChange={(event) => { setCustomerSearch(event.target.value); setForm((current) => ({ ...current, customerId: '' })) }} placeholder="Nome, NUIT ou telefone" value={customerSearch} />
          {customersQuery.isPending ? <Skeleton lines={2} /> : customersQuery.error ? (
            <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(customersQuery.error)}</p><Button onClick={() => void customersQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
          ) : (
            <Select label="Cliente" name="customerId" onChange={(event) => setForm((current) => ({ ...current, customerId: event.target.value }))} required value={form.customerId}>
              <option value="">Seleccione um cliente</option>
              {(customersQuery.data?.data ?? []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}
            </Select>
          )}
          <Input label="Título" name="title" onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} required value={form.title} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Valor total (MT)" min="0" name="totalAmount" onChange={(event) => setForm((current) => ({ ...current, totalAmount: event.target.value }))} required step="0.01" type="number" value={form.totalAmount} />
            <Input label="Sinal (MT)" max={form.totalAmount || undefined} min="0" name="depositAmount" onChange={(event) => setForm((current) => ({ ...current, depositAmount: event.target.value }))} step="0.01" type="number" value={form.depositAmount} />
          </div>
          <Input label="Data de entrega (opcional)" name="deliveryDate" onChange={(event) => setForm((current) => ({ ...current, deliveryDate: event.target.value }))} type="date" value={form.deliveryDate} />
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>
    </div>
  )
}
