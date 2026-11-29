import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { ApiError, api } from '@/lib/api'
import { formatDateTime, formatMoney, formatQty, paymentMethodLabels, type PaymentMethod, type Role } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface SaleHistoryItem {
  id: string
  quantity: string
  unitPrice: string
  total: string
  product: { id: string; name: string; barcode: string | null }
}

interface Sale {
  id: string
  totalAmount: string
  discount: string
  paymentMethod: PaymentMethod
  createdAt: string
  user: { id: string; name: string; email: string }
  items: SaleHistoryItem[]
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface Operator {
  id: string
  name: string
  email: string
  role: Role
}

const paymentMethods: PaymentMethod[] = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT']

function errorText(error: unknown) {
  return error instanceof ApiError ? error.message : 'Não foi possível carregar os dados.'
}

export function SalesPage() {
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [page, setPage] = useState(1)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [userId, setUserId] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const operatorsQuery = useQuery({
    queryKey: ['users', tenantId, 'sales-filter'],
    queryFn: () => api<Operator[]>('/api/users/operators'),
  })

  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (startDate) query.set('startDate', `${startDate}T00:00:00.000Z`)
  if (endDate) query.set('endDate', `${endDate}T23:59:59.999Z`)
  if (paymentMethod) query.set('paymentMethod', paymentMethod)
  if (userId) query.set('userId', userId)

  const salesQuery = useQuery({
    queryKey: ['sales', tenantId, page, startDate, endDate, paymentMethod, userId],
    queryFn: () => api<PageResult<Sale>>(`/api/sales?${query.toString()}`),
  })

  function resetPageAnd(setter: (value: string) => void, value: string) {
    setter(value)
    setPage(1)
  }

  const sales = salesQuery.data?.data ?? []
  const meta = salesQuery.data?.meta
  const operators = operatorsQuery.data ?? []

  return (
    <div className="grid gap-5">
      <PageHeader description="Consulte as vendas e os artigos de cada transacção." title="Vendas" />
      {operatorsQuery.error && (
        <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>Não foi possível carregar os operadores: {errorText(operatorsQuery.error)}</span>
          <Button onClick={() => void operatorsQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      )}
      <Card className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto] xl:items-end">
        <Input label="De" name="startDate" onChange={(event) => resetPageAnd(setStartDate, event.target.value)} type="date" value={startDate} />
        <Input label="Até" name="endDate" onChange={(event) => resetPageAnd(setEndDate, event.target.value)} type="date" value={endDate} />
        <Select label="Método de pagamento" name="paymentMethod" onChange={(event) => resetPageAnd(setPaymentMethod, event.target.value)} value={paymentMethod}>
          <option value="">Todos</option>
          {paymentMethods.map((method) => <option key={method} value={method}>{paymentMethodLabels[method]}</option>)}
        </Select>
        <Select label="Operador" name="userId" onChange={(event) => resetPageAnd(setUserId, event.target.value)} value={userId}>
          <option value="">Todos</option>
          {operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.name}</option>)}
        </Select>
        <Button
          className="sm:col-span-2 xl:col-span-1"
          onClick={() => {
            setStartDate('')
            setEndDate('')
            setPaymentMethod('')
            setUserId('')
            setPage(1)
          }}
          variant="secondary"
        >
          <SlidersHorizontal aria-hidden="true" size={16} /> Limpar filtros
        </Button>
      </Card>

      <Card className="p-0 shadow-none">
        {salesQuery.isPending ? (
          <div className="p-8 text-center text-sm text-ink-500">A carregar vendas…</div>
        ) : salesQuery.error ? (
          <div className="grid justify-items-center gap-3 p-8 text-center">
            <p aria-live="polite" className="text-sm text-danger">{errorText(salesQuery.error)}</p>
            <Button onClick={() => void salesQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : sales.length > 0 ? (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><span className="sr-only">Detalhes</span></TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead>Pagamento</TableHead>
                  <TableHead className="text-right">Desconto</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <Fragment key={sale.id}>
                    <TableRow>
                      <TableCell className="w-10">
                        <Button
                          aria-expanded={Boolean(expanded[sale.id])}
                          aria-label={expanded[sale.id] ? 'Ocultar itens da venda' : 'Ver itens da venda'}
                          className="h-8 min-h-8 w-8 p-0"
                          onClick={() => setExpanded((current) => ({ ...current, [sale.id]: !current[sale.id] }))}
                          variant="ghost"
                        >
                          {expanded[sale.id] ? <ChevronDown aria-hidden="true" size={17} /> : <ChevronRight aria-hidden="true" size={17} />}
                        </Button>
                      </TableCell>
                      <TableCell><span className="whitespace-nowrap">{formatDateTime(sale.createdAt)}</span></TableCell>
                      <TableCell><span className="block font-medium text-ink-900">{sale.user.name}</span><span className="text-xs text-ink-500">{sale.user.email}</span></TableCell>
                      <TableCell><Badge variant="neutral">{paymentMethodLabels[sale.paymentMethod]}</Badge></TableCell>
                      <TableCell className="text-right">{/[1-9]/.test(sale.discount) ? formatMoney(sale.discount) : '—'}</TableCell>
                      <TableCell className="text-right font-semibold text-ink-900">{formatMoney(sale.totalAmount)}</TableCell>
                    </TableRow>
                    {expanded[sale.id] && (
                      <TableRow>
                        <TableCell className="bg-ink-50" colSpan={6}>
                          {sale.items.length > 0 ? (
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[500px] text-left text-xs">
                                <thead className="text-ink-500"><tr><th className="py-2 pr-4 font-medium">Artigo</th><th className="py-2 pr-4 font-medium">Código</th><th className="py-2 pr-4 text-right font-medium">Quantidade</th><th className="py-2 pr-4 text-right font-medium">Preço unitário</th><th className="py-2 text-right font-medium">Total</th></tr></thead>
                                <tbody className="divide-y divide-ink-200">
                                  {sale.items.map((item) => (
                                    <tr key={item.id}>
                                      <td className="py-2 pr-4 font-medium text-ink-800">{item.product.name}</td>
                                      <td className="py-2 pr-4 text-ink-500">{item.product.barcode ?? '—'}</td>
                                      <td className="py-2 pr-4 text-right">{formatQty(item.quantity)}</td>
                                      <td className="py-2 pr-4 text-right">{formatMoney(item.unitPrice)}</td>
                                      <td className="py-2 text-right font-medium">{formatMoney(item.total)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : <EmptyState title="Esta venda não tem itens." />}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
            {meta && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 px-4 py-3">
                <span className="text-sm text-ink-500">{meta.total} vendas · Página {meta.page} de {Math.max(1, meta.totalPages)}</span>
                <div className="flex gap-2">
                  <Button disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} variant="secondary">Anterior</Button>
                  <Button disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} variant="secondary">Seguinte</Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <EmptyState description="Altere os filtros ou registe uma venda para consultar o histórico." title="Nenhuma venda encontrada" />
        )}
      </Card>
    </div>
  )
}