import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { ApiError, api } from '@/lib/api'
import { formatDateTime, formatMoney, paymentMethodLabels, type PaymentMethod } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface CashMovement {
  id: string
  type: 'SUPPLY' | 'BLEED' | 'SALE_IN'
  amount: string
  reason: string | null
  createdAt: string
  user: { id: string; name: string; email: string } | null
}

interface CashRegister {
  id: string
  user: { id: string; name: string; email: string }
  closedBy: { id: string; name: string; email: string } | null
  openingBalance: string
  closingBalance?: string | null
  systemBalance?: string | null
  discrepancy?: string | null
  status: 'OPEN' | 'CLOSED'
  openedAt: string
  closedAt?: string | null
  movements: CashMovement[]
}

interface CashStatusResponse {
  isOpen: boolean
  register: CashRegister | null
}

interface CloseResponse extends CashRegister {
  paymentTotals: Record<PaymentMethod, string>
  customerPaymentTotals: Record<PaymentMethod, string>
}

interface Operator {
  id: string
  name: string
  email: string
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function amountToCents(amount: string): bigint {
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(amount.trim())
  if (!match) return 0n
  const whole = BigInt(match[2] || '0')
  const fraction = BigInt((match[3] || '').padEnd(2, '0').slice(0, 2) || '0')
  const cents = whole * 100n + fraction
  return match[1] ? -cents : cents
}

function centsToAmount(cents: bigint): string {
  const negative = cents < 0n
  const absolute = negative ? -cents : cents
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`
}

function CashHistoryPanel() {
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const role = useSessionStore((state) => state.user?.role)
  const [userId, setUserId] = useState('')
  const [page, setPage] = useState(1)
  const operatorsQuery = useQuery({
    queryKey: ['users', tenantId, 'cash-filter'],
    queryFn: () => api<Operator[]>('/api/users/operators'),
    enabled: role === 'ADMIN',
  })
  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (userId) query.set('userId', userId)
  const historyQuery = useQuery({
    queryKey: ['cash', tenantId, 'history', page, userId],
    queryFn: () => api<PageResult<CashRegister>>(`/api/cash/history?${query.toString()}`),
    enabled: role === 'ADMIN',
  })

  if (role !== 'ADMIN') return null

  const registers = historyQuery.data?.data ?? []
  const meta = historyQuery.data?.meta

  return (
    <Card className="p-0 shadow-none">
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="font-semibold text-ink-900">Histórico de caixas</h2>
          <p className="mt-1 text-sm text-ink-500">Consulte quem abriu, fechou e movimentou cada caixa.</p>
        </div>
        <div className="w-full sm:max-w-xs">
          <Select label="Funcionário" name="cashUserId" onChange={(event) => { setUserId(event.target.value); setPage(1) }} value={userId}>
            <option value="">Todos</option>
            {(operatorsQuery.data ?? []).map((operator) => <option key={operator.id} value={operator.id}>{operator.name}</option>)}
          </Select>
        </div>
      </div>
      {operatorsQuery.error && (
        <div className="flex items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm text-danger">
          <span>Não foi possível carregar os funcionários para o filtro.</span>
          <Button onClick={() => void operatorsQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      )}
      {historyQuery.isPending ? (
        <div className="p-5"><Skeleton lines={4} /></div>
      ) : historyQuery.error ? (
        <div className="grid justify-items-center gap-3 p-6 text-center">
          <p aria-live="polite" className="text-sm text-danger">{errorMessage(historyQuery.error)}</p>
          <Button onClick={() => void historyQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      ) : registers.length > 0 ? (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aberto por</TableHead><TableHead>Abertura</TableHead>
                <TableHead>Fechado por</TableHead><TableHead>Fecho</TableHead>
                <TableHead>Estado</TableHead><TableHead>Movimentos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registers.map((register) => (
                <TableRow key={register.id}>
                  <TableCell><span className="font-medium text-ink-900">{register.user.name}</span><span className="block text-xs text-ink-500">{register.user.email}</span></TableCell>
                  <TableCell>{formatDateTime(register.openedAt)}</TableCell>
                  <TableCell>{register.closedBy ? <><span className="font-medium text-ink-900">{register.closedBy.name}</span><span className="block text-xs text-ink-500">{register.closedBy.email}</span></> : '—'}</TableCell>
                  <TableCell>{register.closedAt ? formatDateTime(register.closedAt) : '—'}</TableCell>
                  <TableCell><Badge variant={register.status === 'OPEN' ? 'success' : 'neutral'}>{register.status === 'OPEN' ? 'Aberto' : 'Fechado'}</Badge></TableCell>
                  <TableCell>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-brand-800">{register.movements.length} movimentos</summary>
                      {register.movements.length > 0 ? (
                        <ul className="mt-2 grid min-w-56 gap-2 text-xs text-ink-600">
                          {register.movements.map((movement) => (
                            <li className="border-t border-ink-100 pt-2" key={movement.id}>
                              <span className="font-medium text-ink-800">{movement.user?.name ?? 'Operador não registado'}</span>
                              <span className="block">{movement.type === 'SUPPLY' ? 'Suprimento' : movement.type === 'BLEED' ? 'Sangria' : 'Venda'} · {formatDateTime(movement.createdAt)}</span>
                              <span className="block">{formatMoney(movement.amount)}{movement.reason ? ` · ${movement.reason}` : ''}</span>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="mt-2 text-xs text-ink-500">Sem movimentos manuais registados.</p>}
                    </details>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {meta && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 px-4 py-3">
              <span className="text-sm text-ink-500">{meta.total} caixas · Página {meta.page} de {Math.max(1, meta.totalPages)}</span>
              <div className="flex gap-2">
                <Button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} variant="secondary">Anterior</Button>
                <Button disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} variant="secondary">Seguinte</Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <EmptyState description="Os caixas abertos e fechados serão apresentados aqui." title="Sem caixas registados" />
      )}
    </Card>
  )
}

export function CashPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const statusQuery = useQuery({
    queryKey: ['cash', tenantId, 'status'],
    queryFn: () => api<CashStatusResponse>('/api/cash/status'),
  })
  const [openingBalance, setOpeningBalance] = useState('')
  const [movementType, setMovementType] = useState<'SUPPLY' | 'BLEED'>('SUPPLY')
  const [movementAmount, setMovementAmount] = useState('')
  const [movementReason, setMovementReason] = useState('')
  const [physicalCount, setPhysicalCount] = useState('')
  const [closedRegister, setClosedRegister] = useState<CloseResponse | null>(null)
  const [error, setError] = useState('')

  const openMutation = useMutation({
    mutationFn: () => api<CashRegister>('/api/cash/open', {
      method: 'POST',
      body: { openingBalance },
    }),
    onSuccess: async () => {
      setOpeningBalance('')
      setClosedRegister(null)
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['cash', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const movementMutation = useMutation({
    mutationFn: () => api<CashMovement>('/api/cash/movement', {
      method: 'POST',
      body: {
        cashRegisterId: statusQuery.data?.register?.id,
        type: movementType,
        amount: movementAmount,
        reason: movementReason,
      },
    }),
    onSuccess: async () => {
      setMovementAmount('')
      setMovementReason('')
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['cash', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const closeMutation = useMutation({
    mutationFn: () => api<CloseResponse>('/api/cash/close', {
      method: 'POST',
      body: {
        cashRegisterId: statusQuery.data?.register?.id,
        physicalCount,
      },
    }),
    onSuccess: async (result) => {
      setClosedRegister(result)
      setPhysicalCount('')
      setError('')
      await queryClient.invalidateQueries({ queryKey: ['cash', tenantId] })
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function handleOpen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    openMutation.mutate()
  }

  function handleMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    movementMutation.mutate()
  }

  function handleClose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    closeMutation.mutate()
  }

  if (statusQuery.isPending) {
    return <Card className="p-6"><p className="text-sm text-ink-500">A carregar o estado do caixa…</p></Card>
  }
  if (statusQuery.error) {
    return (
      <div aria-live="polite" className="grid justify-items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
        <p>{errorMessage(statusQuery.error)}</p>
        <Button onClick={() => void statusQuery.refetch()} variant="secondary">Tentar novamente</Button>
      </div>
    )
  }

  const register = statusQuery.data.register
  const movementHistory = [...(register?.movements ?? [])].sort((first, second) =>
    new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  )

  if (closedRegister) {
    const discrepancy = amountToCents(closedRegister.discrepancy ?? '0')
    const cashMethods: PaymentMethod[] = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT']
    return (
      <div className="grid gap-6">
        <PageHeader description="Resultado do fecho cego do turno." title="Caixa fechado" />
        <CashHistoryPanel />
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <p className="text-sm text-ink-500">Saldo do sistema</p>
            <p className="mt-2 text-2xl font-bold text-ink-900">{formatMoney(closedRegister.systemBalance)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-ink-500">Contagem física</p>
            <p className="mt-2 text-2xl font-bold text-ink-900">{formatMoney(closedRegister.closingBalance)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-ink-500">Divergência</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-2xl font-bold text-ink-900">{formatMoney(centsToAmount(discrepancy < 0n ? -discrepancy : discrepancy))}</p>
              <Badge variant={discrepancy > 0 ? 'success' : discrepancy < 0 ? 'danger' : 'neutral'}>
                {discrepancy > 0n ? 'Sobra' : discrepancy < 0n ? 'Quebra' : 'Sem divergência'}
              </Badge>
            </div>
          </Card>
        </div>
        <Card className="p-0 shadow-none">
          <div className="px-5 py-4">
            <h2 className="font-semibold text-ink-900">Totais por método de pagamento</h2>
            <p className="mt-1 text-sm text-ink-500">Vendas e recebimentos de dívidas neste turno.</p>
          </div>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Método</TableHead><TableHead className="text-right">Vendas</TableHead><TableHead className="text-right">Recebimentos</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {cashMethods.map((method) => (
                <TableRow key={method}>
                  <TableCell>{paymentMethodLabels[method]}</TableCell>
                  <TableCell className="text-right">{formatMoney(closedRegister.paymentTotals[method])}</TableCell>
                  <TableCell className="text-right">{formatMoney(closedRegister.customerPaymentTotals[method])}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader description="Acompanhe o turno, registe movimentos e faça o fecho cego." title="Caixa" />
      <CashHistoryPanel />
      {error && <div aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</div>}
      {!register ? (
        <Card className="mx-auto w-full max-w-xl p-6 sm:p-8">
          <EmptyState description="Indique o fundo de maneio disponível no início do turno." title="Não há caixa aberto" />
          <form className="grid gap-4" onSubmit={handleOpen}>
            <Input autoFocus label="Fundo de maneio (MT)" min="0" name="openingBalance" onChange={(event) => setOpeningBalance(event.target.value)} required step="0.01" type="number" value={openingBalance} />
            <Button disabled={openMutation.isPending} fullWidth type="submit">{openMutation.isPending ? 'A abrir…' : 'Abrir caixa'}</Button>
          </form>
        </Card>
      ) : (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2"><h2 className="font-semibold text-ink-900">Turno aberto</h2><Badge variant="success">Aberto</Badge></div>
              <p className="mt-1 text-sm text-ink-500">Aberto {formatDateTime(register.openedAt)}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium text-ink-500">Fundo de maneio inicial</p>
              <p className="mt-1 text-lg font-semibold text-ink-900">{formatMoney(register.openingBalance)}</p>
            </div>
          </Card>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <h2 className="font-semibold text-ink-900">Movimento de caixa</h2>
              <p className="mt-1 text-sm text-ink-500">Registe suprimentos ou sangrias com o respectivo motivo.</p>
              <form className="mt-5 grid gap-4" onSubmit={handleMovement}>
                <Select label="Tipo de movimento" name="movementType" onChange={(event) => setMovementType(event.target.value as 'SUPPLY' | 'BLEED')} value={movementType}>
                  <option value="SUPPLY">Suprimento</option><option value="BLEED">Sangria</option>
                </Select>
                <Input label="Valor (MT)" min="0.01" name="movementAmount" onChange={(event) => setMovementAmount(event.target.value)} required step="0.01" type="number" value={movementAmount} />
                <Input label="Motivo" name="movementReason" onChange={(event) => setMovementReason(event.target.value)} required value={movementReason} />
                <Button disabled={movementMutation.isPending} type="submit">
                  {movementType === 'SUPPLY' ? <ArrowDownLeft aria-hidden="true" size={17} /> : <ArrowUpRight aria-hidden="true" size={17} />}
                  {movementMutation.isPending ? 'A registar…' : 'Registar movimento'}
                </Button>
              </form>
            </Card>
            <Card>
              <h2 className="font-semibold text-ink-900">Fecho cego</h2>
              <p className="mt-1 text-sm leading-6 text-ink-500">Conte o numerário físico e submeta o valor. O saldo teórico só será apresentado depois do fecho.</p>
              <form className="mt-5 grid gap-4" onSubmit={handleClose}>
                <Input autoComplete="off" label="Contagem física (MT)" min="0" name="physicalCount" onChange={(event) => setPhysicalCount(event.target.value)} required step="0.01" type="number" value={physicalCount} />
                <Button disabled={closeMutation.isPending} type="submit" variant="danger">{closeMutation.isPending ? 'A fechar…' : 'Fechar caixa'}</Button>
              </form>
            </Card>
          </div>
          <Card className="p-0 shadow-none">
            <div className="px-5 py-4"><h2 className="font-semibold text-ink-900">Movimentos deste turno</h2><p className="mt-1 text-sm text-ink-500">{movementHistory.length} movimentos registados</p></div>
            {movementHistory.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Movimento</TableHead><TableHead>Operador</TableHead><TableHead>Motivo</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
                <TableBody>
                  {movementHistory.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell>{formatDateTime(movement.createdAt)}</TableCell>
                      <TableCell>{movement.type === 'SUPPLY' ? 'Suprimento' : movement.type === 'BLEED' ? 'Sangria' : 'Venda'}</TableCell>
                      <TableCell>{movement.user?.name ?? 'Operador não registado'}</TableCell>
                      <TableCell>{movement.reason || '—'}</TableCell>
                      <TableCell className="text-right">{formatMoney(movement.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState description="Os suprimentos e sangrias deste turno serão listados aqui." title="Sem movimentos manuais" />
            )}
          </Card>
        </>
      )}
    </div>
  )
}