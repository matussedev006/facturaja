import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { AppLayout, HomeRedirect } from '@/components/AppLayout'
import { LoginPage, RegisterPage, VerifyEmailPage } from '@/pages/AuthPages'
import { CashPage } from '@/pages/CashPage'
import { useSessionStore } from '@/stores/session'
import type { BusinessType, Role } from '@/lib/format'
import { PosPage } from '@/pages/PosPage'
import { SalesPage } from '@/pages/SalesPage'
import { CatalogPage } from '@/pages/CatalogPage'
import { CustomersPage } from '@/pages/CustomersPage'
import { RestaurantPage } from '@/pages/RestaurantPage'
import { ServiceOrdersPage } from '@/pages/ServiceOrdersPage'
import { PharmacyPage } from '@/pages/PharmacyPage'
import { LoansPage } from '@/pages/LoansPage'
import { RecipesPage } from '@/pages/RecipesPage'
import { TeamPage } from '@/pages/TeamPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { PlatformAdminPage } from '@/pages/PlatformAdminPage'
import { HelpPage } from '@/pages/HelpPage'

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)

interface GuardProps {
  children?: ReactNode
}

export function RequireAuth({ children }: GuardProps) {
  const token = useSessionStore((state) => state.token)
  const location = useLocation()
  if (!token) {
    return <Navigate replace state={{ from: location }} to="/entrar" />
  }
  return children ?? <Outlet />
}

interface RequireRoleProps extends GuardProps {
  roles: Role[]
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const role = useSessionStore((state) => state.user?.role)
  if (!role || !roles.includes(role)) {
    return <Navigate replace to="/403" />
  }
  return children ?? <Outlet />
}

interface RequireBusinessProps extends GuardProps {
  types: BusinessType[]
}

export function RequireBusiness({ types, children }: RequireBusinessProps) {
  const businessType = useSessionStore((state) => state.tenant?.businessType)
  if (!businessType || !types.includes(businessType)) {
    return <Navigate replace to="/403" />
  }
  return children ?? <Outlet />
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className="inline-flex items-center gap-2.5 font-bold tracking-tight text-ink-900" to="/">
      <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-brand-700 text-sm text-white">FJ</span>
      <span className={light ? 'text-white' : ''}>FacturaJá</span>
    </Link>
  )
}

function LandingPage() {
  const modules = [
    {
      title: 'Retalho e Produção',
      description: 'Gestão de lojas e pequenos produtores, do catálogo à transformação.',
      features: ['Ponto de venda', 'Fichas técnicas', 'Stock e matérias-primas'],
    },
    {
      title: 'Restauração',
      description: 'Uma operação ligada entre sala, cozinha, caixa e gestão.',
      features: ['Mesas e comandas', 'Pedidos à cozinha', 'Fecho de conta'],
    },
    {
      title: 'Serviços e Encomendas',
      description: 'Acompanhe trabalhos, entregas e pagamentos num único fluxo.',
      features: ['Ordens de serviço', 'Sinais e pagamentos', 'Produtos e serviços'],
    },
    {
      title: 'Farmácia',
      description: 'Controlo de produtos de saúde e rastreabilidade dos seus lotes.',
      features: ['Lotes e validades', 'Saída por validade', 'Alertas de stock'],
    },
    {
      title: 'Microcrédito',
      description: 'Organize clientes, empréstimos, cobranças e saldos.',
      features: ['Gestão de clientes', 'Acompanhamento de empréstimos', 'Registo de cobranças'],
    },
  ]
  const capabilities = [
    ['Caixa com fecho cego', 'Confira o numerário sem depender do saldo esperado.'],
    ['Ponto de venda', 'Registe vendas com rapidez e acompanhe cada pagamento.'],
    ['Controlo de acessos por papel', 'Dê à equipa acesso adequado às suas funções.'],
    ['Clientes e crédito', 'Mantenha os dados e saldos dos clientes organizados.'],
    ['Painel de indicadores', 'Consulte os principais números da operação.'],
    ['Controlo de stock', 'Acompanhe entradas, saídas e níveis mínimos.'],
  ]

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-ink-200 bg-white">
        <nav aria-label="Navegação principal" className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link className="text-xl font-bold tracking-tight text-ink-900" to="/">FacturaJá</Link>
          <div className="hidden items-center gap-7 md:flex">
            <a className="text-sm font-medium text-ink-600 hover:text-ink-900" href="#modulos">Módulos</a>
            <a className="text-sm font-medium text-ink-600 hover:text-ink-900" href="#funcionalidades">Funcionalidades</a>
          </div>
          <div className="flex items-center gap-2">
            <Link className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-sm font-semibold text-ink-700 hover:bg-ink-50" to="/entrar">Entrar</Link>
            <Link className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800" to="/registar">Criar conta</Link>
          </div>
        </nav>
      </header>
      <main>
        <section className="border-b border-ink-200 bg-ink-50">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-800">FacturaJá · Gestão comercial</p>
            <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-tight tracking-tight text-ink-900 sm:text-6xl">
              Gestão comercial para pequenas e médias empresas
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-600">
              Vendas, caixa e stock num só sistema, pensado para acompanhar o dia-a-dia do seu negócio.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-800" to="/registar">
                Criar conta <ArrowRight aria-hidden="true" size={17} />
              </Link>
              <Link className="inline-flex min-h-11 items-center justify-center rounded-lg border border-ink-300 bg-white px-5 py-3 text-sm font-semibold text-ink-700 hover:bg-ink-100" to="/entrar">
                Entrar
              </Link>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20" id="modulos">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-brand-800">Feito para a sua operação</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">Módulos por tipo de negócio</h2>
            <p className="mt-3 text-sm leading-6 text-ink-600">Escolha a área que melhor descreve a sua empresa e trabalhe com ferramentas adequadas à sua actividade.</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <Card className="p-5 shadow-none" key={module.title}>
                <h3 className="text-base font-semibold text-ink-900">{module.title}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-ink-600">{module.description}</p>
                <ul className="mt-4 grid gap-2 border-t border-ink-100 pt-4">
                  {module.features.map((feature) => (
                    <li className="flex items-center gap-2 text-sm text-ink-700" key={feature}>
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-700" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
        <section className="border-y border-ink-200 bg-ink-50" id="funcionalidades">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-brand-800">Uma base para trabalhar melhor</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">Funcionalidades transversais</h2>
            </div>
            <div className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map(([title, description]) => (
                <article className="border-l-2 border-brand-600 pl-4" key={title}>
                  <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-7 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span className="font-semibold text-ink-700">FacturaJá</span>
        <span>Gestão comercial para empresas moçambicanas.</span>
      </footer>
    </div>
  )
}

function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <Card className="w-full max-w-lg p-8 sm:p-10">
        <Brand />
        <div className="mt-8">
          <PageHeader title={title} description={description} />
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800" to="/">Voltar ao início</Link>
          <Link className="inline-flex min-h-10 items-center justify-center rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50" to="/entrar">Entrar</Link>
        </div>
      </Card>
    </main>
  )
}

function ForbiddenPage() {
  return <PlaceholderPage title="Acesso não permitido" description="Não tem permissões para aceder a esta página." />
}

function NotFoundPage() {
  return <PlaceholderPage title="Página não encontrada" description="O endereço que procura não existe ou foi movido." />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LandingPage />} path="/" />
        <Route element={<LoginPage />} path="/entrar" />
        <Route element={<RegisterPage />} path="/registar" />
        <Route element={<VerifyEmailPage />} path="/verificar" />
        <Route element={<ForbiddenPage />} path="/403" />
        <Route element={<RequireAuth />} path="/app">
          <Route element={<AppLayout />}>
            <Route element={<HomeRedirect />} index />
            <Route element={<Suspense fallback={<Card className="p-6"><Skeleton lines={4} /></Card>}><RequireRole roles={['ADMIN', 'MANAGER']}><DashboardPage /></RequireRole></Suspense>} path="dashboard" />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER']}><PosPage /></RequireRole>} path="pos" />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER']}><CashPage /></RequireRole>} path="cash" />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER']}><CatalogPage /></RequireRole>} path="catalog" />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER']}><CustomersPage /></RequireRole>} path="customers" />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER']}><SalesPage /></RequireRole>} path="sales" />
            <Route element={<RequireRole roles={['ADMIN']}><TeamPage /></RequireRole>} path="team" />
            <Route element={<ProfilePage />} path="profile" />
            <Route element={<HelpPage />} path="ajuda" />
            <Route element={<RequireRole roles={['SUPERADMIN']}><PlatformAdminPage /></RequireRole>} path="platform" />
            <Route element={<RequireBusiness types={['RETAIL']}><RequireRole roles={['ADMIN', 'MANAGER']}><RecipesPage /></RequireRole></RequireBusiness>} path="recipes" />
            <Route element={<RequireBusiness types={['RESTAURANT']}><RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER', 'ATTENDANT']}><RestaurantPage /></RequireRole></RequireBusiness>} path="restaurant" />
            <Route element={<RequireBusiness types={['SERVICES']}><RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER']}><ServiceOrdersPage /></RequireRole></RequireBusiness>} path="service-orders" />
            <Route element={<RequireBusiness types={['PHARMACY']}><RequireRole roles={['ADMIN', 'MANAGER', 'CASHIER']}><PharmacyPage /></RequireRole></RequireBusiness>} path="batches" />
            <Route element={<RequireBusiness types={['CREDIT']}><RequireRole roles={['ADMIN', 'MANAGER']}><LoansPage /></RequireRole></RequireBusiness>} path="loans" />
          </Route>
        </Route>
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
    </BrowserRouter>
  )
}
