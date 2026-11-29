import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { api, ApiError } from '@/lib/api'
import { formatMoney, formatQty, productUnitShortLabels, type BusinessType, type ProductUnit } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface DashboardSummary {
  sales: {
    todayTotal: string
    todayCount: number
  }
  stock: {
    criticalCount: number
    criticalItems: Array<{
      id: string
      name: string
      currentStock: string
      minStock: string | null
      unit: ProductUnit
    }>
  }
  serviceOrders: { activeCount: number }
  loans: { activeCount: number; totalCapitalToRecover: string }
  restaurant: { openTableCount: number }
}

interface SalesTrend {
  days: number
  data: Array<{
    date: string
    total: string
    count: number
  }>
}

const dateFormatter = new Intl.DateTimeFormat('pt-MZ', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail?: string
}) {
  return (
    <Card className="p-5 shadow-none">
      <div>
        <p className="text-sm font-medium text-ink-500">{label}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-ink-900">{value}</p>
        {detail && <p className="mt-1 text-xs text-ink-500">{detail}</p>}
      </div>
    </Card>
  )
}

function dateLabel(dateValue: string): string {
  const date = new Date(`${dateValue}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? dateValue : dateFormatter.format(date)
}

export function DashboardPage() {
  const businessType: BusinessType = useSessionStore((state) => state.tenant?.businessType ?? 'RETAIL')
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const summaryQuery = useQuery({
    queryKey: ['dashboard', tenantId, 'summary'],
    queryFn: () => api<DashboardSummary>('/api/dashboard/summary'),
  })
  const trendQuery = useQuery({
    queryKey: ['dashboard', tenantId, 'sales-trend', 14],
    queryFn: () => api<SalesTrend>('/api/dashboard/sales-trend?days=14'),
  })

  if (summaryQuery.isPending || trendQuery.isPending) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Painel" description="Resumo da actividade da sua empresa." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: businessType === 'SERVICES' || businessType === 'CREDIT' || businessType === 'RESTAURANT' ? 4 : 3 }, (_, index) => (
            <Card className="p-5" key={index}><Skeleton lines={2} /></Card>
          ))}
        </div>
        <Card className="h-80 p-5"><Skeleton lines={5} /></Card>
      </div>
    )
  }

  const errors = [summaryQuery.error, trendQuery.error].filter((error): error is Error => error instanceof Error)
  if (errors.length > 0) {
    const message = errors.map((error) => error instanceof ApiError ? error.message : 'Não foi possível carregar os indicadores.').join(' ')
    return (
      <div className="grid gap-6">
        <PageHeader title="Painel" description="Resumo da actividade da sua empresa." />
        <div aria-live="polite" className="grid gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          <p>{message}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void summaryQuery.refetch()} variant="secondary">Tentar indicadores</Button>
            <Button onClick={() => void trendQuery.refetch()} variant="secondary">Tentar vendas</Button>
          </div>
        </div>
      </div>
    )
  }

  const summary = summaryQuery.data!
  const trend = trendQuery.data!
  const trendHasSales = trend.data.some((day) => Number(day.total) > 0)
  const moduleMetric = businessType === 'SERVICES'
    ? { label: 'Ordens activas', value: String(summary.serviceOrders.activeCount) }
    : businessType === 'CREDIT'
      ? { label: 'Empréstimos activos', value: String(summary.loans.activeCount) }
      : businessType === 'RESTAURANT'
        ? { label: 'Comandas abertas', value: String(summary.restaurant.openTableCount) }
        : null

  return (
    <div className="grid gap-6">
      <PageHeader title="Painel" description="Resumo da actividade da sua empresa." />
      <section aria-label="Indicadores" className={`grid gap-4 sm:grid-cols-2 ${moduleMetric ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        <MetricCard detail="Vendas registadas hoje" label="Vendas de hoje" value={formatMoney(summary.sales.todayTotal)} />
        <MetricCard detail="Vendas registadas hoje" label="Número de vendas" value={String(summary.sales.todayCount)} />
        <MetricCard detail="Produtos abaixo do stock mínimo" label="Stock crítico" value={String(summary.stock.criticalCount)} />
        {moduleMetric && <MetricCard label={moduleMetric.label} value={moduleMetric.value} />}
      </section>

      <Card className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-ink-900">Vendas dos últimos 14 dias</h2>
          <p className="mt-1 text-sm text-ink-500">Total diário em meticais.</p>
        </div>
        {trendHasSales ? (
          <div aria-label="Gráfico de vendas dos últimos 14 dias" className="h-72 w-full" role="img">
            <ResponsiveContainer height="100%" width="100%">
              <BarChart data={trend.data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis axisLine={false} dataKey="date" tickFormatter={dateLabel} tickLine={false} tick={{ fill: 'var(--color-secondary)', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--color-secondary)', fontSize: 12 }} tickFormatter={(value: number) => new Intl.NumberFormat('pt-MZ', { notation: 'compact' }).format(value)} />
                <Tooltip
                  formatter={(value) => [formatMoney(Number(value)), 'Vendas']}
                  labelFormatter={(label) => dateLabel(String(label))}
                  contentStyle={{ borderColor: 'var(--color-border)', borderRadius: 6 }}
                />
                <Bar dataKey="total" fill="var(--color-primary)" maxBarSize={34} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState description="As vendas diárias aparecerão aqui quando a sua empresa começar a vender." title="Ainda não há vendas neste período" />
        )}
      </Card>

      <Card className="p-0 shadow-none">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <h2 className="font-semibold text-ink-900">Produtos com stock crítico</h2>
            <p className="mt-1 text-sm text-ink-500">Até 20 produtos no ou abaixo do stock mínimo.</p>
          </div>
          <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-700">{summary.stock.criticalCount}</span>
        </div>
        {summary.stock.criticalItems.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead className="text-right">Stock actual</TableHead>
                <TableHead className="text-right">Stock mínimo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.stock.criticalItems.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium text-ink-900">{product.name}</TableCell>
                  <TableCell className="text-right">{formatQty(product.currentStock)} {productUnitShortLabels[product.unit]}</TableCell>
                  <TableCell className="text-right">{formatQty(product.minStock)} {productUnitShortLabels[product.unit]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState description="Quando houver produtos no ou abaixo do mínimo, serão listados aqui." title="Sem produtos com stock crítico" />
        )}
      </Card>
    </div>
  )
}
