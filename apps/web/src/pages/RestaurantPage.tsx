import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { ApiError, api } from '@/lib/api'
import { formatMoney, formatQty, paymentMethodLabels, type PaymentMethod } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

type TableStatus = 'FREE' | 'OCCUPIED' | 'BILL_REQUESTED'
type OrderItemStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED' | 'PAID'

interface RestaurantTable {
  id: string
  number: number
  name: string | null
  status: TableStatus
}

interface OrderItem {
  id: string
  quantity: string
  unitPrice: string
  totalPrice: string
  status: OrderItemStatus
  product: { id: string; name: string }
}

interface TableOrders {
  table: RestaurantTable
  items: OrderItem[]
  total: string
}

interface Product {
  id: string
  name: string
  barcode: string | null
  price: string
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface CashStatus {
  isOpen: boolean
  register: { id: string; openingBalance: string } | null
}

interface TableForm {
  number: string
  name: string
}

const tableStatusLabels: Record<TableStatus, string> = {
  FREE: 'Livre',
  OCCUPIED: 'Ocupada',
  BILL_REQUESTED: 'Conta solicitada',
}

const itemStatusLabels: Record<OrderItemStatus, string> = {
  PENDING: 'Pendente',
  PREPARING: 'Em preparação',
  READY: 'Pronto',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelado',
  PAID: 'Pago',
}

const itemStatusVariants: Record<OrderItemStatus, 'neutral' | 'success' | 'warning' | 'danger'> = {
  PENDING: 'warning',
  PREPARING: 'warning',
  READY: 'success',
  DELIVERED: 'neutral',
  CANCELLED: 'danger',
  PAID: 'success',
}

const tableStatusVariants: Record<TableStatus, 'neutral' | 'success' | 'warning'> = {
  FREE: 'success',
  OCCUPIED: 'warning',
  BILL_REQUESTED: 'warning',
}

const tableStatuses: TableStatus[] = ['FREE', 'OCCUPIED', 'BILL_REQUESTED']
const paymentMethods: PaymentMethod[] = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT']
const emptyTable: TableForm = { number: '', name: '' }

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

export function RestaurantPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const role = useSessionStore((state) => state.user?.role)
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [createTableOpen, setCreateTableOpen] = useState(false)
  const [tableForm, setTableForm] = useState<TableForm>(emptyTable)
  const [productSearch, setProductSearch] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [error, setError] = useState('')

  const canManageTable = role === 'ADMIN' || role === 'MANAGER'
  const canCheckout = role === 'ADMIN' || role === 'MANAGER' || role === 'CASHIER'

  const tablesQuery = useQuery({
    queryKey: ['restaurant', tenantId, 'tables'],
    queryFn: () => api<RestaurantTable[]>('/api/restaurant/tables'),
  })
  const selectedTable = tablesQuery.data?.find((table) => table.id === selectedTableId) ?? null
  const ordersQuery = useQuery({
    queryKey: ['restaurant', tenantId, 'orders', selectedTableId],
    queryFn: () => api<TableOrders>(`/api/restaurant/tables/${selectedTableId}/orders`),
    enabled: selectedTableId !== null,
  })
  const productsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'restaurant-products', productSearch],
    queryFn: () => api<PageResult<Product>>(`/api/catalog/products?page=1&limit=20${productSearch.trim() ? `&search=${encodeURIComponent(productSearch.trim())}` : ''}`),
    enabled: selectedTableId !== null && canManageTable,
  })
  const cashQuery = useQuery({
    queryKey: ['cash', tenantId, 'status'],
    queryFn: () => api<CashStatus>('/api/cash/status'),
    enabled: selectedTableId !== null && canCheckout,
  })

  async function refreshTable(tableId: string) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['restaurant', tenantId, 'tables'] }),
      queryClient.invalidateQueries({ queryKey: ['restaurant', tenantId, 'orders', tableId] }),
    ])
  }

  const createTableMutation = useMutation({
    mutationFn: () => api<RestaurantTable>('/api/restaurant/tables', {
      method: 'POST',
      body: { number: tableForm.number, name: tableForm.name.trim() || undefined },
    }),
    onSuccess: async () => {
      setCreateTableOpen(false)
      setTableForm(emptyTable)
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['restaurant', tenantId, 'tables'] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const addItemMutation = useMutation({
    mutationFn: ({ tableId, productId, itemQuantity }: { tableId: string; productId: string; itemQuantity: string }) =>
      api<OrderItem>(`/api/restaurant/tables/${tableId}/orders`, {
        method: 'POST',
        body: { productId, quantity: itemQuantity },
      }),
    onSuccess: async (_, variables) => {
      setQuantity('1')
      setSelectedProductId('')
      setProductSearch('')
      setError('')
      await refreshTable(variables.tableId)
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const updateTableMutation = useMutation({
    mutationFn: ({ tableId, status }: { tableId: string; status: TableStatus }) =>
      api<RestaurantTable>(`/api/restaurant/tables/${tableId}/status`, {
        method: 'PATCH',
        body: { status },
      }),
    onSuccess: async (_, variables) => {
      setError('')
      await refreshTable(variables.tableId)
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const checkoutMutation = useMutation({
    mutationFn: ({ tableId, cashRegisterId, method }: { tableId: string; cashRegisterId: string; method: PaymentMethod }) =>
      api(`/api/restaurant/tables/${tableId}/checkout`, {
        method: 'POST',
        body: { cashRegisterId, paymentMethod: method },
      }),
    onSuccess: async (_, variables) => {
      setError('')
      await Promise.all([
        refreshTable(variables.tableId),
        queryClient.invalidateQueries({ queryKey: ['sales', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['cash', tenantId] }),
      ])
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function submitTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    createTableMutation.mutate()
  }

  function submitOrderItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedTableId || !selectedProductId) return
    setError('')
    addItemMutation.mutate({ tableId: selectedTableId, productId: selectedProductId, itemQuantity: quantity })
  }

  const tables = tablesQuery.data ?? []
  const orderData = ordersQuery.data
  const activeRegister = cashQuery.data?.isOpen ? cashQuery.data.register : null

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={canManageTable ? <Button onClick={() => { setTableForm(emptyTable); setError(''); setCreateTableOpen(true) }}><Plus aria-hidden="true" size={16} /> Nova mesa</Button> : undefined}
        description="Mesas, comandas e fecho de conta."
        title="Mesas e comandas"
      />
      {error && !selectedTableId && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
      {tablesQuery.isPending ? <Card><Skeleton lines={5} /></Card> : tablesQuery.error ? (
        <Card className="grid justify-items-center gap-3">
          <p className="text-sm text-danger">{errorMessage(tablesQuery.error)}</p>
          <Button onClick={() => void tablesQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </Card>
      ) : tables.length === 0 ? (
        <Card>
          <EmptyState
            action={canManageTable ? <Button onClick={() => setCreateTableOpen(true)}><Plus aria-hidden="true" size={16} /> Nova mesa</Button> : undefined}
            description={canManageTable ? 'Crie uma mesa para começar a registar comandas.' : 'Ainda não existem mesas registadas.'}
            title="Sem mesas"
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <button
              aria-label={`Abrir ${table.name ?? `Mesa ${table.number}`}, ${tableStatusLabels[table.status]}`}
              className="rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
              key={table.id}
              onClick={() => { setSelectedTableId(table.id); setError('') }}
              type="button"
            >
              <Card className="grid min-h-32 gap-4 transition-colors hover:border-brand-300">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-ink-900">{table.name ?? `Mesa ${table.number}`}</p>
                    <p className="mt-1 text-sm text-ink-500">Mesa {table.number}</p>
                  </div>
                  <Badge variant={tableStatusVariants[table.status]}>{tableStatusLabels[table.status]}</Badge>
                </div>
                <span className="text-sm font-medium text-brand-800">Ver comanda</span>
              </Card>
            </button>
          ))}
        </div>
      )}

      {selectedTable && (
        <div
          className="fixed inset-0 z-40 bg-ink-900/40"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedTableId(null)
          }}
        >
          <aside aria-label={`Comanda de ${selectedTable.name ?? `Mesa ${selectedTable.number}`}`} aria-modal="true" className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-ink-200 bg-white" role="dialog">
            <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-ink-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-ink-900">{selectedTable.name ?? `Mesa ${selectedTable.number}`}</h2>
                <Badge className="mt-2" variant={tableStatusVariants[selectedTable.status]}>{tableStatusLabels[selectedTable.status]}</Badge>
              </div>
              <Button aria-label="Fechar painel" className="h-9 min-h-9 w-9 p-0" onClick={() => setSelectedTableId(null)} variant="ghost"><X aria-hidden="true" size={18} /></Button>
            </header>
            <div className="grid flex-1 content-start gap-5 p-5">
              {error && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
              {canManageTable && (
                <Select
                  label="Estado da mesa"
                  name="tableStatus"
                  onChange={(event) => updateTableMutation.mutate({ tableId: selectedTable.id, status: event.target.value as TableStatus })}
                  value={selectedTable.status}
                >
                  {tableStatuses.map((status) => <option key={status} value={status}>{tableStatusLabels[status]}</option>)}
                </Select>
              )}
              <section className="grid gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-ink-900">Comanda</h3>
                  {ordersQuery.isFetching && <span className="text-xs text-ink-500">A actualizar…</span>}
                </div>
                {ordersQuery.isPending ? <Skeleton lines={4} /> : ordersQuery.error ? (
                  <div className="grid gap-2 text-sm">
                    <p className="text-danger">{errorMessage(ordersQuery.error)}</p>
                    <Button onClick={() => void ordersQuery.refetch()} variant="secondary">Tentar novamente</Button>
                  </div>
                ) : orderData?.items.length ? (
                  <ul className="divide-y divide-ink-100 border-y border-ink-100">
                    {orderData.items.map((item) => (
                      <li className="grid gap-2 py-3" key={item.id}>
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-medium text-ink-900">{item.product.name}</span>
                          <Badge variant={itemStatusVariants[item.status]}>{itemStatusLabels[item.status]}</Badge>
                        </div>
                        <div className="flex justify-between gap-3 text-sm text-ink-500">
                          <span>{formatQty(item.quantity)} × {formatMoney(item.unitPrice)}</span>
                          <span className="font-medium text-ink-800">{formatMoney(item.totalPrice)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="rounded-lg border border-dashed border-ink-300 px-4 py-6 text-center text-sm text-ink-500">Esta comanda não tem itens activos.</p>}
                <div className="flex justify-between border-t border-ink-200 pt-3 font-semibold text-ink-900">
                  <span>Total</span><span>{formatMoney(orderData?.total)}</span>
                </div>
                {orderData?.items.length ? <p className="text-xs text-ink-500">O cancelamento de itens não está disponível na API.</p> : null}
              </section>

              {canManageTable && (
                <section className="grid gap-3 border-t border-ink-200 pt-5">
                  <h3 className="font-semibold text-ink-900">Adicionar item</h3>
                  <Input aria-label="Pesquisar produto" onChange={(event) => { setProductSearch(event.target.value); setSelectedProductId('') }} placeholder="Pesquisar produto ou código de barras" value={productSearch} />
                  {productsQuery.isPending ? <Skeleton lines={2} /> : productsQuery.error ? (
                    <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(productsQuery.error)}</p><Button onClick={() => void productsQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
                  ) : productsQuery.data?.data.length ? (
                    <Select label="Produto" name="restaurantProduct" onChange={(event) => setSelectedProductId(event.target.value)} value={selectedProductId}>
                      <option value="">Seleccione um produto</option>
                      {productsQuery.data.data.map((product) => <option key={product.id} value={product.id}>{product.name} · {formatMoney(product.price)}</option>)}
                    </Select>
                  ) : <p className="text-sm text-ink-500">Nenhum produto encontrado.</p>}
                  <form className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={submitOrderItem}>
                    <Input label="Quantidade" min="0.001" name="quantity" onChange={(event) => setQuantity(event.target.value)} required step="0.001" type="number" value={quantity} />
                    <Button disabled={!selectedProductId || addItemMutation.isPending} type="submit">{addItemMutation.isPending ? 'A lançar…' : 'Lançar item'}</Button>
                  </form>
                </section>
              )}

              {canCheckout && (
                <section className="grid gap-3 border-t border-ink-200 pt-5">
                  <h3 className="font-semibold text-ink-900">Fechar conta</h3>
                  {cashQuery.isPending ? <Skeleton lines={2} /> : cashQuery.error ? (
                    <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(cashQuery.error)}</p><Button onClick={() => void cashQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
                  ) : !activeRegister ? (
                    <div className="grid gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm text-warning">Abra o seu caixa antes de fechar a conta.</p>
                      <Link className="text-sm font-semibold text-brand-800 underline" to="/app/cash">Ir para o caixa</Link>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-ink-500">Caixa aberto do utilizador · Fundo inicial {formatMoney(activeRegister.openingBalance)}</p>
                      <Select label="Método de pagamento" name="checkoutPaymentMethod" onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} value={paymentMethod}>
                        {paymentMethods.map((method) => <option key={method} value={method}>{paymentMethodLabels[method]}</option>)}
                      </Select>
                      <Button
                        disabled={!orderData?.items.length || checkoutMutation.isPending}
                        onClick={() => checkoutMutation.mutate({ tableId: selectedTable.id, cashRegisterId: activeRegister.id, method: paymentMethod })}
                      >
                        {checkoutMutation.isPending ? 'A fechar conta…' : 'Fechar conta e emitir venda'}
                      </Button>
                    </>
                  )}
                </section>
              )}
            </div>
          </aside>
        </div>
      )}

      <Modal
        footer={<div className="flex justify-end gap-2"><Button onClick={() => setCreateTableOpen(false)} variant="secondary">Cancelar</Button><Button disabled={createTableMutation.isPending} form="table-form" type="submit">{createTableMutation.isPending ? 'A guardar…' : 'Criar mesa'}</Button></div>}
        onClose={() => setCreateTableOpen(false)}
        open={createTableOpen}
        title="Nova mesa"
      >
        <form className="grid gap-4" id="table-form" onSubmit={submitTable}>
          <Input label="Número da mesa" min="1" name="number" onChange={(event) => setTableForm((form) => ({ ...form, number: event.target.value }))} required step="1" type="number" value={tableForm.number} />
          <Input label="Nome (opcional)" name="name" onChange={(event) => setTableForm((form) => ({ ...form, name: event.target.value }))} value={tableForm.name} />
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>
    </div>
  )
}
