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

type LoanStatus = 'PENDING' | 'ACTIVE' | 'PAID' | 'DEFAULTED'

interface Customer {
  id: string
  name: string
  phone: string | null
}

interface Loan {
  id: string
  principal: string
  interestRate: string
  totalAmount: string
  status: LoanStatus
  dueDate: string
  collateral: string | null
  customer: Customer
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface LoanForm {
  customerId: string
  principal: string
  interestRate: string
  dueDate: string
  collateral: string
}

const emptyLoan: LoanForm = { customerId: '', principal: '', interestRate: '', dueDate: '', collateral: '' }
const statuses: LoanStatus[] = ['PENDING', 'ACTIVE', 'PAID', 'DEFAULTED']
const statusLabels: Record<LoanStatus, string> = {
  PENDING: 'Pendente',
  ACTIVE: 'Activo',
  PAID: 'Liquidado',
  DEFAULTED: 'Em incumprimento',
}
const statusVariants: Record<LoanStatus, 'neutral' | 'success' | 'warning' | 'danger'> = {
  PENDING: 'neutral',
  ACTIVE: 'warning',
  PAID: 'success',
  DEFAULTED: 'danger',
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function formatInterestRate(value: string): string {
  return `${new Intl.NumberFormat('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value))}%`
}

function isOverdue(loan: Loan): boolean {
  return (loan.status === 'ACTIVE' || loan.status === 'PENDING')
    && Date.parse(loan.dueDate) < Date.now()
}

function dayKey(value: string): number {
  return Date.parse(`${value.slice(0, 10)}T00:00:00Z`)
}

export function LoansPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<LoanForm>(emptyLoan)
  const [customerSearch, setCustomerSearch] = useState('')
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedCustomerSearch(customerSearch.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [customerSearch])

  const loansQuery = useQuery({
    queryKey: ['loans', tenantId, page, statusFilter],
    queryFn: () => api<PageResult<Loan>>(`/api/loans?page=${page}&limit=20${statusFilter ? `&status=${statusFilter}` : ''}`),
  })
  const allLoansQuery = useQuery({
    queryKey: ['loans', tenantId, 'overdue'],
    queryFn: async () => {
      const firstPage = await api<PageResult<Loan>>('/api/loans?page=1&limit=100')
      if (firstPage.meta.totalPages <= 1) return firstPage.data
      const remainingPages = await Promise.all(
        Array.from({ length: firstPage.meta.totalPages - 1 }, (_, index) =>
          api<PageResult<Loan>>(`/api/loans?page=${index + 2}&limit=100`),
        ),
      )
      return [...firstPage.data, ...remainingPages.flatMap((result) => result.data)]
    },
  })
  const customersQuery = useQuery({
    queryKey: ['customers', tenantId, 'loans', debouncedCustomerSearch],
    queryFn: () => api<PageResult<Customer>>(`/api/customers?page=1&limit=100${debouncedCustomerSearch ? `&search=${encodeURIComponent(debouncedCustomerSearch)}` : ''}`),
    enabled: modalOpen,
  })

  const createMutation = useMutation({
    mutationFn: () => api<Loan>('/api/loans', {
      method: 'POST',
      body: {
        customerId: form.customerId,
        principal: form.principal,
        interestRate: form.interestRate,
        dueDate: form.dueDate,
        ...(form.collateral.trim() ? { collateral: form.collateral.trim() } : {}),
      },
    }),
    onSuccess: async () => {
      setModalOpen(false)
      setForm(emptyLoan)
      setCustomerSearch('')
      setError('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['loans', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['loans', tenantId, 'overdue'] }),
      ])
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: LoanStatus }) =>
      api<Loan>(`/api/loans/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: async () => {
      setError('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['loans', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['loans', tenantId, 'overdue'] }),
      ])
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function submitLoan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    createMutation.mutate()
  }

  const loans = loansQuery.data?.data ?? []
  const meta = loansQuery.data?.meta
  const overdueLoans = (allLoansQuery.data ?? [])
    .filter(isOverdue)
    .sort((first, second) => dayKey(first.dueDate) - dayKey(second.dueDate))

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={<Button onClick={() => { setForm(emptyLoan); setCustomerSearch(''); setError(''); setModalOpen(true) }}><Plus aria-hidden="true" size={16} /> Novo empréstimo</Button>}
        description="Acompanhe capital, vencimentos e situações de incumprimento."
        title="Empréstimos"
      />
      <Card className="grid gap-4 p-4 sm:grid-cols-[minmax(15rem,24rem)_1fr] sm:items-end">
        <Select label="Filtrar por estado" name="loanStatusFilter" onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} value={statusFilter}>
          <option value="">Todos os estados</option>
          {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </Select>
        {statusFilter && <Button onClick={() => { setStatusFilter(''); setPage(1) }} variant="secondary">Limpar filtro</Button>}
      </Card>

      <Card className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-ink-900">Alertas de atraso</h2><p className="mt-1 text-sm text-ink-500">Empréstimos pendentes ou activos com vencimento ultrapassado.</p></div>
          {!allLoansQuery.isPending && !allLoansQuery.error && <Badge variant={overdueLoans.length ? 'danger' : 'success'}>{overdueLoans.length} em atraso</Badge>}
        </div>
        {allLoansQuery.isPending ? <Skeleton lines={3} /> : allLoansQuery.error ? (
          <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(allLoansQuery.error)}</p><Button onClick={() => void allLoansQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
        ) : overdueLoans.length ? (
          <ul className="divide-y divide-ink-100 border-y border-ink-100">
            {overdueLoans.slice(0, 5).map((loan) => (
              <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={loan.id}>
                <span className="font-medium text-ink-900">{loan.customer.name}<span className="ml-2 text-sm font-normal text-ink-500">· {formatDate(loan.dueDate)}</span></span>
                <span className="flex items-center gap-2"><Badge variant="danger">Em atraso</Badge><span className="text-sm">{formatMoney(loan.totalAmount)}</span></span>
              </li>
            ))}
            {overdueLoans.length > 5 && <li className="py-3 text-sm text-ink-500">E mais {overdueLoans.length - 5} empréstimos em atraso.</li>}
          </ul>
        ) : <p className="text-sm text-ink-500">Não há empréstimos pendentes ou activos em atraso.</p>}
      </Card>

      <Card className="grid gap-4 p-0 shadow-none">
        {loansQuery.isPending ? <div className="p-5"><Skeleton lines={5} /></div> : loansQuery.error ? (
          <div className="grid justify-items-center gap-3 p-5 text-center"><p className="text-sm text-danger">{errorMessage(loansQuery.error)}</p><Button onClick={() => void loansQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
        ) : loans.length === 0 ? (
          <EmptyState action={<Button onClick={() => setModalOpen(true)}><Plus aria-hidden="true" size={16} /> Novo empréstimo</Button>} description={statusFilter ? 'Não existem empréstimos com este estado.' : 'Registe um empréstimo para acompanhar o capital e o vencimento.'} title="Nenhum empréstimo" />
        ) : (
          <>
            <Table>
              <TableHeader><TableRow><TableHead>Mutuário</TableHead><TableHead>Capital</TableHead><TableHead className="text-right">Taxa</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Vencimento</TableHead><TableHead>Estado</TableHead><TableHead>Actualizar estado</TableHead></TableRow></TableHeader>
              <TableBody>
                {loans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell><span className="font-medium text-ink-900">{loan.customer.name}</span>{loan.collateral && <span className="block text-xs text-ink-500">Garantia: {loan.collateral}</span>}</TableCell>
                    <TableCell>{formatMoney(loan.principal)}</TableCell>
                    <TableCell className="text-right">{formatInterestRate(loan.interestRate)}</TableCell>
                    <TableCell className="text-right">{formatMoney(loan.totalAmount)}</TableCell>
                    <TableCell>{formatDate(loan.dueDate)}{isOverdue(loan) && <span className="ml-2"><Badge variant="danger">Atrasado</Badge></span>}</TableCell>
                    <TableCell><Badge variant={statusVariants[loan.status]}>{statusLabels[loan.status]}</Badge></TableCell>
                    <TableCell>
                      <Select aria-label={`Estado do empréstimo de ${loan.customer.name}`} className="min-w-40" name={`loan-status-${loan.id}`} onChange={(event) => statusMutation.mutate({ id: loan.id, status: event.target.value as LoanStatus })} value={loan.status}>
                        {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {meta && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3"><span className="text-sm text-ink-500">{meta.total} empréstimos · Página {meta.page} de {Math.max(1, meta.totalPages)}</span><div className="flex gap-2"><Button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} variant="secondary">Anterior</Button><Button disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} variant="secondary">Seguinte</Button></div></div>}
          </>
        )}
      </Card>

      <Modal
        footer={<div className="flex justify-end gap-2"><Button onClick={() => setModalOpen(false)} variant="secondary">Cancelar</Button><Button disabled={createMutation.isPending} form="loan-form" type="submit">{createMutation.isPending ? 'A guardar…' : 'Criar empréstimo'}</Button></div>}
        onClose={() => setModalOpen(false)}
        open={modalOpen}
        title="Novo empréstimo"
      >
        <form className="grid gap-4" id="loan-form" onSubmit={submitLoan}>
          <Input aria-label="Pesquisar cliente" label="Pesquisar cliente" onChange={(event) => { setCustomerSearch(event.target.value); setForm((current) => ({ ...current, customerId: '' })) }} placeholder="Nome, NUIT ou telefone" value={customerSearch} />
          {customersQuery.isPending ? <Skeleton lines={2} /> : customersQuery.error ? (
            <div className="grid gap-2 text-sm"><p className="text-danger">{errorMessage(customersQuery.error)}</p><Button onClick={() => void customersQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
          ) : (
            <Select label="Cliente" name="customerId" onChange={(event) => setForm((current) => ({ ...current, customerId: event.target.value }))} required value={form.customerId}>
              <option value="">Seleccione um cliente</option>
              {(customersQuery.data?.data ?? []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}
            </Select>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Capital (MT)" min="0.01" name="principal" onChange={(event) => setForm((current) => ({ ...current, principal: event.target.value }))} required step="0.01" type="number" value={form.principal} />
            <Input label="Taxa de juro (%)" min="0" name="interestRate" onChange={(event) => setForm((current) => ({ ...current, interestRate: event.target.value }))} required step="0.01" type="number" value={form.interestRate} />
          </div>
          <Input label="Data de vencimento" name="dueDate" onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))} required type="date" value={form.dueDate} />
          <Input label="Garantia (opcional)" name="collateral" onChange={(event) => setForm((current) => ({ ...current, collateral: event.target.value }))} value={form.collateral} />
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>
    </div>
  )
}
