import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { ApiError, api } from '@/lib/api'
import { businessTypeLabels, formatDate, formatDateTime, formatMoney, type BusinessType } from '@/lib/format'

type TenantStatus = 'ACTIVE' | 'SUSPENDED'
type FeedbackFilter = 'all' | 'unread'

interface PlatformOverview {
  companies: { total: number; active: number; suspended: number }
  activeUsers: number
  sales: { count: number; totalAmount: string }
  unreadFeedback: number
}

interface Company {
  id: string
  name: string
  nuit: string
  businessType: BusinessType
  plan: string
  planStatus: TenantStatus
  createdAt: string
}

interface FeedbackItem {
  id: string
  rating: number
  category: 'SUGGESTION' | 'BUG' | 'PRAISE' | 'OTHER'
  comment: string | null
  pageRoute: string
  isRead: boolean
  createdAt: string
  user: { id: string; name: string; email: string; role: string }
  tenant: { id: string; name: string; nuit: string }
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

const feedbackCategoryLabels: Record<FeedbackItem['category'], string> = {
  SUGGESTION: 'Sugestão',
  BUG: 'Problema',
  PRAISE: 'Elogio',
  OTHER: 'Outro',
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível carregar os dados. Tente novamente.'
}

export function PlatformAdminPage() {
  const queryClient = useQueryClient()
  const [companyPage, setCompanyPage] = useState(1)
  const [companyStatus, setCompanyStatus] = useState('')
  const [feedbackPage, setFeedbackPage] = useState(1)
  const [feedbackFilter, setFeedbackFilter] = useState<FeedbackFilter>('unread')
  const [companyToChange, setCompanyToChange] = useState<Company | null>(null)

  const overviewQuery = useQuery({
    queryKey: ['platform', 'overview'],
    queryFn: () => api<PlatformOverview>('/api/admin/overview'),
  })

  const companyParams = new URLSearchParams({ page: String(companyPage), limit: '20' })
  if (companyStatus) companyParams.set('status', companyStatus)
  const companiesQuery = useQuery({
    queryKey: ['platform', 'companies', companyPage, companyStatus],
    queryFn: () => api<PageResult<Company>>(`/api/admin/companies?${companyParams.toString()}`),
  })

  const feedbackParams = new URLSearchParams({
    page: String(feedbackPage),
    limit: '20',
    filter: feedbackFilter,
  })
  const feedbackQuery = useQuery({
    queryKey: ['platform', 'feedback', feedbackPage, feedbackFilter],
    queryFn: () => api<PageResult<FeedbackItem>>(`/api/admin/feedback?${feedbackParams.toString()}`),
  })

  const statusMutation = useMutation({
    mutationFn: () => {
      if (!companyToChange) throw new Error('Seleccione uma empresa.')
      const status: TenantStatus = companyToChange.planStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
      return api<Company>(`/api/admin/companies/${companyToChange.id}/status`, {
        method: 'PATCH',
        body: { status },
      })
    },
    onSuccess: async () => {
      setCompanyToChange(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['platform', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['platform', 'companies'] }),
      ])
    },
  })

  const readMutation = useMutation({
    mutationFn: (feedbackId: string) => api(`/api/admin/feedback/${feedbackId}/read`, { method: 'PATCH' }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['platform', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['platform', 'feedback'] }),
      ])
    },
  })

  const overview = overviewQuery.data
  const companies = companiesQuery.data?.data ?? []
  const feedbackItems = feedbackQuery.data?.data ?? []
  const companyMeta = companiesQuery.data?.meta
  const feedbackMeta = feedbackQuery.data?.meta

  return (
    <div className="grid gap-6">
      <PageHeader description="Acompanhe empresas, utilização e feedback de toda a plataforma." title="Painel da plataforma" />

      {overviewQuery.isPending ? (
        <Card className="p-5"><Skeleton lines={3} /></Card>
      ) : overviewQuery.error ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          <span>{errorMessage(overviewQuery.error)}</span>
          <Button onClick={() => void overviewQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      ) : overview && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="Empresas" value={String(overview.companies.total)} detail={`${overview.companies.active} activas · ${overview.companies.suspended} suspensas`} />
          <Metric label="Utilizadores activos" value={String(overview.activeUsers)} />
          <Metric label="Vendas registadas" value={String(overview.sales.count)} />
          <Metric label="Volume total de vendas" value={formatMoney(overview.sales.totalAmount)} />
          <Metric label="Feedback não lido" value={String(overview.unreadFeedback)} />
        </div>
      )}

      <Card className="p-0 shadow-none">
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 py-4">
          <div>
            <h2 className="font-semibold text-ink-900">Empresas</h2>
            <p className="mt-1 text-sm text-ink-500">O plano Beta Gratuito não limita funcionalidades.</p>
          </div>
          <div className="w-full sm:max-w-xs">
            <Select label="Estado" name="companyStatus" onChange={(event) => { setCompanyStatus(event.target.value); setCompanyPage(1) }} value={companyStatus}>
              <option value="">Todas</option>
              <option value="ACTIVE">Activas</option>
              <option value="SUSPENDED">Suspensas</option>
            </Select>
          </div>
        </div>
        {companiesQuery.isPending ? (
          <div className="p-5"><Skeleton lines={5} /></div>
        ) : companiesQuery.error ? (
          <div className="grid justify-items-center gap-3 p-6 text-center">
            <p aria-live="polite" className="text-sm text-danger">{errorMessage(companiesQuery.error)}</p>
            <Button onClick={() => void companiesQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : companies.length > 0 ? (
          <>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Empresa</TableHead><TableHead>Tipo de negócio</TableHead><TableHead>Plano</TableHead><TableHead>Estado</TableHead><TableHead>Registada</TableHead><TableHead className="text-right">Acção</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {companies.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell><span className="block font-medium text-ink-900">{company.name}</span><span className="text-xs text-ink-500">NUIT {company.nuit}</span></TableCell>
                    <TableCell>{businessTypeLabels[company.businessType]}</TableCell>
                    <TableCell>{company.plan === 'BETA_FREE' ? 'Beta Gratuito' : company.plan}</TableCell>
                    <TableCell><Badge variant={company.planStatus === 'ACTIVE' ? 'success' : 'danger'}>{company.planStatus === 'ACTIVE' ? 'Activa' : 'Suspensa'}</Badge></TableCell>
                    <TableCell>{formatDate(company.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button onClick={() => { setCompanyToChange(company); statusMutation.reset() }} variant="secondary">
                        {company.planStatus === 'ACTIVE' ? 'Suspender' : 'Activar'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {companyMeta && (
              <Pagination page={companyPage} totalPages={companyMeta.totalPages} total={companyMeta.total} onPageChange={setCompanyPage} itemLabel="empresas" />
            )}
          </>
        ) : (
          <EmptyState description="Não existem empresas para este filtro." title="Nenhuma empresa encontrada" />
        )}
      </Card>

      <Card className="p-0 shadow-none">
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-ink-900">Feedback dos utilizadores</h2>
              {(overview?.unreadFeedback ?? 0) > 0 && <Badge variant="warning">{overview?.unreadFeedback} por ler</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-500">Avaliações e observações enviadas através da aplicação.</p>
          </div>
          <div className="w-full sm:max-w-xs">
            <Select label="Mostrar" name="feedbackFilter" onChange={(event) => { setFeedbackFilter(event.target.value as FeedbackFilter); setFeedbackPage(1) }} value={feedbackFilter}>
              <option value="unread">Não lidos</option>
              <option value="all">Todos</option>
            </Select>
          </div>
        </div>
        {feedbackQuery.isPending ? (
          <div className="p-5"><Skeleton lines={5} /></div>
        ) : feedbackQuery.error ? (
          <div className="grid justify-items-center gap-3 p-6 text-center">
            <p aria-live="polite" className="text-sm text-danger">{errorMessage(feedbackQuery.error)}</p>
            <Button onClick={() => void feedbackQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : feedbackItems.length > 0 ? (
          <>
            <div className="divide-y divide-ink-100">
              {feedbackItems.map((feedback) => (
                <article className="grid gap-3 p-5" key={feedback.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span aria-label={`${feedback.rating} em 5 estrelas`} className="text-lg tracking-wide text-brand-700">{'★'.repeat(feedback.rating)}<span className="text-ink-300">{'★'.repeat(5 - feedback.rating)}</span></span>
                        <Badge variant="neutral">{feedbackCategoryLabels[feedback.category]}</Badge>
                        {!feedback.isRead && <Badge variant="warning">Não lido</Badge>}
                      </div>
                      <p className="text-xs text-ink-500">{formatDateTime(feedback.createdAt)} · {feedback.pageRoute}</p>
                    </div>
                    {!feedback.isRead && (
                      <Button disabled={readMutation.isPending} onClick={() => readMutation.mutate(feedback.id)} variant="secondary">
                        Marcar como lido
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p><span className="text-ink-500">Utilizador:</span> <span className="font-medium text-ink-900">{feedback.user.name}</span> <span className="text-ink-500">({feedback.user.email})</span></p>
                    <p><span className="text-ink-500">Empresa:</span> <span className="font-medium text-ink-900">{feedback.tenant.name}</span> <span className="text-ink-500">· NUIT {feedback.tenant.nuit}</span></p>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-ink-700">{feedback.comment || 'Sem observações adicionais.'}</p>
                </article>
              ))}
            </div>
            {feedbackMeta && (
              <Pagination page={feedbackPage} totalPages={feedbackMeta.totalPages} total={feedbackMeta.total} onPageChange={setFeedbackPage} itemLabel="feedbacks" />
            )}
          </>
        ) : (
          <EmptyState description={feedbackFilter === 'unread' ? 'Não há feedbacks por ler.' : 'Os feedbacks enviados aparecerão aqui.'} title="Sem feedback" />
        )}
        {readMutation.error && <p aria-live="polite" className="border-t border-ink-100 px-5 py-3 text-sm text-danger">{errorMessage(readMutation.error)}</p>}
      </Card>

      <Modal
        footer={(
          <div className="flex justify-end gap-2">
            <Button onClick={() => setCompanyToChange(null)} variant="secondary">Cancelar</Button>
            <Button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate()} variant={companyToChange?.planStatus === 'ACTIVE' ? 'danger' : 'primary'}>
              {statusMutation.isPending ? 'A guardar…' : companyToChange?.planStatus === 'ACTIVE' ? 'Suspender empresa' : 'Activar empresa'}
            </Button>
          </div>
        )}
        onClose={() => setCompanyToChange(null)}
        open={companyToChange !== null}
        title={companyToChange?.planStatus === 'ACTIVE' ? 'Suspender empresa' : 'Activar empresa'}
      >
        {companyToChange && (
          <div className="grid gap-3">
            <p className="text-sm text-ink-700">
              {companyToChange.planStatus === 'ACTIVE'
                ? `A empresa ${companyToChange.name} deixará de poder usar os endpoints da plataforma até ser activada novamente.`
                : `A empresa ${companyToChange.name} voltará a poder usar a plataforma.`}
            </p>
            {statusMutation.error && <p aria-live="polite" className="text-sm text-danger">{errorMessage(statusMutation.error)}</p>}
          </div>
        )}
      </Modal>
    </div>
  )
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <Card className="p-4 shadow-none">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-2 text-xl font-semibold text-ink-900">{value}</p>
      {detail && <p className="mt-1 text-xs text-ink-500">{detail}</p>}
    </Card>
  )
}

function Pagination({
  page,
  totalPages,
  total,
  itemLabel,
  onPageChange,
}: {
  page: number
  totalPages: number
  total: number
  itemLabel: string
  onPageChange: (page: number) => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 px-4 py-3">
      <span className="text-sm text-ink-500">{total} {itemLabel} · Página {page} de {Math.max(1, totalPages)}</span>
      <div className="flex gap-2">
        <Button disabled={page <= 1} onClick={() => onPageChange(page - 1)} variant="secondary">Anterior</Button>
        <Button disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} variant="secondary">Seguinte</Button>
      </div>
    </div>
  )
}
