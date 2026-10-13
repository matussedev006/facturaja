import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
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
import { formatMoney, paymentMethodLabels, type PaymentMethod } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface Customer {
  id: string
  name: string
  nuit: string | null
  phone: string | null
  email: string | null
  creditLimit: string
  balance: string
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface CashStatus {
  isOpen: boolean
  register: { id: string } | null
}

interface CustomerForm {
  name: string
  phone: string
  nuit: string
  email: string
  creditLimit: string
}

interface PaymentForm {
  amount: string
  paymentMethod: Exclude<PaymentMethod, 'CREDIT_ACCOUNT'>
}

const emptyCustomer: CustomerForm = { name: '', phone: '', nuit: '', email: '', creditLimit: '0' }
const emptyPayment: PaymentForm = { amount: '', paymentMethod: 'CASH' }
const paymentMethods: PaymentForm['paymentMethod'][] = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER']

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function isPositiveDecimal(value: string): boolean {
  const normalized = value.trim()
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return false
  return normalized.replace('.', '').split('').some((digit) => digit !== '0')
}

export function CustomersPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [customerModal, setCustomerModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [customerForm, setCustomerForm] = useState<CustomerForm>(emptyCustomer)
  const [paymentCustomer, setPaymentCustomer] = useState<Customer | null>(null)
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(emptyPayment)
  const [error, setError] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [search])

  const customersQuery = useQuery({
    queryKey: ['customers', tenantId, debouncedSearch, page],
    queryFn: () => api<PageResult<Customer>>(`/api/customers?page=${page}&limit=20${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ''}`),
  })
  const cashQuery = useQuery({
    queryKey: ['cash', tenantId, 'status'],
    queryFn: () => api<CashStatus>('/api/cash/status'),
    enabled: paymentCustomer !== null,
  })

  const saveCustomerMutation = useMutation({
    mutationFn: () => editingCustomer
      ? api<Customer>(`/api/customers/${editingCustomer.id}`, {
          method: 'PATCH',
          body: {
            name: customerForm.name.trim(),
            phone: customerForm.phone.trim() || null,
            nuit: customerForm.nuit.trim() || null,
            creditLimit: customerForm.creditLimit,
          },
        })
      : api<Customer>('/api/customers', {
          method: 'POST',
          body: {
            name: customerForm.name.trim(),
            phone: customerForm.phone.trim() || undefined,
            nuit: customerForm.nuit.trim() || undefined,
            email: customerForm.email.trim() || undefined,
          },
        }),
    onSuccess: async () => {
      setCustomerModal(false)
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['customers', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const paymentMutation = useMutation({
    mutationFn: () => api(`/api/customers/${paymentCustomer?.id}/payments`, {
      method: 'POST',
      body: {
        amount: paymentForm.amount,
        paymentMethod: paymentForm.paymentMethod,
        cashRegisterId: cashQuery.data?.register?.id,
      },
    }),
    onSuccess: async () => {
      setPaymentCustomer(null)
      setPaymentForm(emptyPayment)
      setError('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customers', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['cash', tenantId] }),
      ])
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function openNewCustomer() {
    setEditingCustomer(null)
    setCustomerForm(emptyCustomer)
    setError('')
    setCustomerModal(true)
  }

  function openEditCustomer(customer: Customer) {
    setEditingCustomer(customer)
    setCustomerForm({
      name: customer.name,
      phone: customer.phone ?? '',
      nuit: customer.nuit ?? '',
      email: customer.email ?? '',
      creditLimit: customer.creditLimit,
    })
    setError('')
    setCustomerModal(true)
  }

  function submitCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    saveCustomerMutation.mutate()
  }

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    paymentMutation.mutate()
  }

  const customers = customersQuery.data?.data ?? []
  const meta = customersQuery.data?.meta
  const cashIsOpen = cashQuery.data?.isOpen === true && Boolean(cashQuery.data.register?.id)

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={<Button onClick={openNewCustomer}><Plus aria-hidden="true" size={16} /> Novo cliente</Button>}
        description="Dados de contacto, saldos e limites de crédito dos clientes."
        title="Clientes"
      />
      {error && !customerModal && !paymentCustomer && <div aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</div>}
      <Card className="grid gap-4 p-0 shadow-none">
        <div className="p-4 sm:p-5">
          <Input
            aria-label="Pesquisar clientes"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar por nome, NUIT ou telefone"
            value={search}
          />
        </div>
        {customersQuery.isPending ? (
          <div className="px-5 pb-5"><Skeleton lines={5} /></div>
        ) : customersQuery.error ? (
          <div className="grid justify-items-center gap-3 px-5 pb-5 text-center">
            <p className="text-sm text-danger">{errorMessage(customersQuery.error)}</p>
            <Button onClick={() => void customersQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : customers.length === 0 ? (
          <EmptyState
            action={!debouncedSearch ? <Button onClick={openNewCustomer}><Plus aria-hidden="true" size={16} /> Novo cliente</Button> : undefined}
            description={debouncedSearch ? 'Experimente outro nome, NUIT ou telefone.' : 'Registe clientes para acompanhar os seus saldos e pagamentos.'}
            title="Nenhum cliente encontrado"
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead><TableHead>NUIT</TableHead><TableHead>Telefone</TableHead>
                  <TableHead className="text-right">Saldo</TableHead><TableHead className="text-right">Limite</TableHead>
                  <TableHead className="text-right">Acções</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell><span className="font-medium text-ink-900">{customer.name}</span>{customer.email && <span className="block text-xs text-ink-500">{customer.email}</span>}</TableCell>
                    <TableCell>{customer.nuit || '—'}</TableCell>
                    <TableCell>{customer.phone || '—'}</TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium">{formatMoney(customer.balance)}</span>
                      {isPositiveDecimal(customer.balance) && <span className="ml-2"><Badge variant="warning">Saldo devedor</Badge></span>}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatMoney(customer.creditLimit)}
                      {isPositiveDecimal(customer.creditLimit) && <span className="ml-2"><Badge variant="neutral">Limite</Badge></span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button disabled={!isPositiveDecimal(customer.balance)} onClick={() => { setPaymentCustomer(customer); setPaymentForm({ ...emptyPayment, amount: customer.balance }); setError('') }} variant="secondary">Registar pagamento</Button>
                        <Button aria-label={`Editar ${customer.name}`} className="px-3" onClick={() => openEditCustomer(customer)} variant="secondary"><Pencil aria-hidden="true" size={16} /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {meta && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3">
                <span className="text-sm text-ink-500">{meta.total} clientes · Página {meta.page} de {Math.max(1, meta.totalPages)}</span>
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
        footer={(
          <div className="flex justify-end gap-2">
            <Button onClick={() => setCustomerModal(false)} variant="secondary">Cancelar</Button>
            <Button disabled={saveCustomerMutation.isPending} form="customer-form" type="submit">{saveCustomerMutation.isPending ? 'A guardar…' : 'Guardar cliente'}</Button>
          </div>
        )}
        onClose={() => setCustomerModal(false)}
        open={customerModal}
        title={editingCustomer ? 'Editar cliente' : 'Novo cliente'}
      >
        <form className="grid gap-4" id="customer-form" onSubmit={submitCustomer}>
          <Input label="Nome" name="name" onChange={(event) => setCustomerForm((form) => ({ ...form, name: event.target.value }))} required value={customerForm.name} />
          <Input label="Telefone" name="phone" onChange={(event) => setCustomerForm((form) => ({ ...form, phone: event.target.value }))} value={customerForm.phone} />
          {!editingCustomer && <Input label="Email" name="email" onChange={(event) => setCustomerForm((form) => ({ ...form, email: event.target.value }))} type="email" value={customerForm.email} />}
          <Input label="NUIT" maxLength={9} minLength={editingCustomer || customerForm.nuit ? 9 : undefined} name="nuit" onChange={(event) => setCustomerForm((form) => ({ ...form, nuit: event.target.value.replace(/\D/g, '').slice(0, 9) }))} pattern="\d{9}" value={customerForm.nuit} />
          {editingCustomer && <Input label="Limite de crédito (MT)" min="0" name="creditLimit" onChange={(event) => setCustomerForm((form) => ({ ...form, creditLimit: event.target.value }))} required step="0.01" type="number" value={customerForm.creditLimit} />}
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>

      <Modal
        footer={cashIsOpen ? (
          <div className="flex justify-end gap-2">
            <Button onClick={() => setPaymentCustomer(null)} variant="secondary">Cancelar</Button>
            <Button disabled={paymentMutation.isPending} form="payment-form" type="submit">{paymentMutation.isPending ? 'A registar…' : 'Registar pagamento'}</Button>
          </div>
        ) : undefined}
        onClose={() => setPaymentCustomer(null)}
        open={paymentCustomer !== null}
        title={`Registar pagamento${paymentCustomer ? ` · ${paymentCustomer.name}` : ''}`}
      >
        {cashQuery.isPending ? <Skeleton lines={3} /> : cashQuery.error ? (
          <div className="grid gap-3">
            <p aria-live="polite" className="text-sm text-danger">{errorMessage(cashQuery.error)}</p>
            <Button onClick={() => void cashQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : !cashIsOpen ? (
          <div className="grid gap-3">
            <p className="text-sm text-warning">Para registar um pagamento, é necessário ter um caixa aberto.</p>
            <Button onClick={() => window.location.assign('/app/cash')} variant="secondary">Ir para o caixa</Button>
          </div>
        ) : (
          <form className="grid gap-4" id="payment-form" onSubmit={submitPayment}>
            <p className="text-sm text-ink-500">Saldo devedor: {formatMoney(paymentCustomer?.balance)}</p>
            <Input label="Montante (MT)" max={paymentCustomer?.balance} min="0.01" name="amount" onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} required step="0.01" type="number" value={paymentForm.amount} />
            <Select label="Método de pagamento" name="paymentMethod" onChange={(event) => setPaymentForm((form) => ({ ...form, paymentMethod: event.target.value as PaymentForm['paymentMethod'] }))} value={paymentForm.paymentMethod}>
              {paymentMethods.map((method) => <option key={method} value={method}>{paymentMethodLabels[method]}</option>)}
            </Select>
            {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
          </form>
        )}
      </Modal>
    </div>
  )
}
