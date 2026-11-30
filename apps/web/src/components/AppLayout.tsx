import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  Boxes,
  ClipboardList,
  CreditCard,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Receipt,
  Shield,
  ShoppingCart,
  Settings,
  Table2,
  Users,
  WalletCards,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/BrandMark'
import { ApiError, api } from '@/lib/api'
import { businessTypeLabels, roleLabels, type BusinessType, type Role } from '@/lib/format'
import { useSessionStore, type SessionTenant, type SessionUser } from '@/stores/session'
import { FeedbackButton } from '@/components/FeedbackButton'

interface AuthMeResponse {
  user: SessionUser
  tenant: Omit<SessionTenant, 'id'>
}

interface NavigationItem {
  label: string
  path: string
  icon: LucideIcon
  roles: Role[]
  businesses?: BusinessType[]
}

const managementRoles: Role[] = ['ADMIN', 'MANAGER']
const salesRoles: Role[] = ['ADMIN', 'MANAGER', 'CASHIER']
const allRoles: Role[] = ['ADMIN', 'MANAGER', 'CASHIER', 'ATTENDANT']
const platformRoles: Role[] = ['SUPERADMIN']

const navigationItems: NavigationItem[] = [
  { label: 'Painel', path: '/app/dashboard', icon: LayoutDashboard, roles: managementRoles },
  { label: 'Ponto de venda', path: '/app/pos', icon: ShoppingCart, roles: salesRoles },
  { label: 'Caixa', path: '/app/cash', icon: WalletCards, roles: salesRoles },
  { label: 'Catálogo', path: '/app/catalog', icon: Boxes, roles: managementRoles },
  { label: 'Clientes', path: '/app/customers', icon: Users, roles: salesRoles },
  { label: 'Vendas', path: '/app/sales', icon: Receipt, roles: managementRoles },
  { label: 'Equipa', path: '/app/team', icon: Users, roles: ['ADMIN'] },
  { label: 'Perfil e empresa', path: '/app/profile', icon: Settings, roles: allRoles },
  { label: 'Manual e Ajuda', path: '/app/ajuda', icon: CircleHelp, roles: [...allRoles, 'SUPERADMIN'] },
  { label: 'Plataforma', path: '/app/platform', icon: Shield, roles: platformRoles },
  { label: 'Fichas técnicas', path: '/app/recipes', icon: ClipboardList, roles: managementRoles, businesses: ['RETAIL'] },
  { label: 'Mesas e comandas', path: '/app/restaurant', icon: Table2, roles: allRoles, businesses: ['RESTAURANT'] },
  { label: 'Ordens de serviço', path: '/app/service-orders', icon: Activity, roles: salesRoles, businesses: ['SERVICES'] },
  { label: 'Lotes e validades', path: '/app/batches', icon: Pill, roles: salesRoles, businesses: ['PHARMACY'] },
  { label: 'Empréstimos', path: '/app/loans', icon: CreditCard, roles: managementRoles, businesses: ['CREDIT'] },
]

export function AppLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const token = useSessionStore((state) => state.token)
  const user = useSessionStore((state) => state.user)
  const tenant = useSessionStore((state) => state.tenant)
  const clearSession = useSessionStore((state) => state.clearSession)
  const refreshIdentity = useSessionStore((state) => state.refreshIdentity)
  const meQuery = useQuery({
    queryKey: ['auth', 'me', user?.id],
    queryFn: () => api<AuthMeResponse>('/api/auth/me'),
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  useEffect(() => {
    if (!mobileNavOpen) return

    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileNavOpen])

  useEffect(() => {
    if (meQuery.data) refreshIdentity(meQuery.data)
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      clearSession()
      queryClient.clear()
      navigate('/entrar', { replace: true })
    }
  }, [clearSession, meQuery.data, meQuery.error, navigate, queryClient, refreshIdentity])

  const items = navigationItems.filter((item) =>
    user !== null
    && tenant !== null
    && item.roles.includes(user.role)
    && (!item.businesses || item.businesses.includes(tenant.businessType)),
  )

  function signOut() {
    clearSession()
    queryClient.clear()
    navigate('/entrar', { replace: true })
  }

  return (
    <div className="min-h-screen w-full bg-ink-50 lg:flex">
      {mobileNavOpen && (
        <button
          aria-label="Fechar navegação"
          className="fixed inset-0 z-40 bg-ink-900/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          type="button"
        />
      )}
      <aside className={`${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-50 flex h-screen h-dvh w-72 max-w-[82vw] shrink-0 flex-col border-r border-ink-200 bg-white transition-transform duration-200 lg:sticky lg:inset-auto lg:top-0 lg:h-screen lg:w-60 lg:max-w-none lg:translate-x-0`}>
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-ink-100 px-5">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark className="size-9 rounded-lg object-cover" />
            <span className="text-lg font-bold tracking-tight text-ink-900">FacturaJá</span>
          </div>
          <Button aria-label="Fechar navegação" className="h-11 min-h-11 w-11 shrink-0 p-0 lg:hidden" onClick={() => setMobileNavOpen(false)} variant="ghost">
            <X aria-hidden="true" size={20} />
          </Button>
        </div>
        <nav aria-label="Navegação da aplicação" className="grid flex-1 content-start gap-1 overflow-y-auto p-3">
          {items.map(({ label, path, icon: Icon }) => (
            <NavLink
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors lg:min-h-9 ${isActive ? 'bg-brand-50 text-brand-900' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'}`}
              onClick={() => setMobileNavOpen(false)}
              key={path}
              to={path}
            >
              <Icon aria-hidden="true" size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-ink-100 p-4">
          <p className="truncate text-sm font-semibold text-ink-800">{user?.name}</p>
          <p className="mt-0.5 truncate text-xs text-ink-500">{user ? roleLabels[user.role] : ''}</p>
          {user?.role !== 'SUPERADMIN' && <p className="mt-1 truncate text-xs text-ink-500">{tenant ? businessTypeLabels[tenant.businessType] : ''}</p>}
        </div>
      </aside>

      <div className="min-w-0 flex-1 overflow-x-clip">
        <header className="flex min-h-16 items-center justify-between gap-4 border-b border-ink-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button aria-expanded={mobileNavOpen} aria-label={mobileNavOpen ? 'Fechar navegação' : 'Abrir navegação'} className="h-11 min-h-11 w-11 shrink-0 p-0 lg:hidden" onClick={() => setMobileNavOpen((open) => !open)} variant="secondary">
              <Menu aria-hidden="true" size={21} />
            </Button>
            <BrandMark className="size-9 shrink-0 rounded-lg object-cover lg:hidden" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{user?.role === 'SUPERADMIN' ? 'FacturaJá · Plataforma' : tenant?.name ?? 'FacturaJá'}</p>
              <p className="truncate text-xs text-ink-500">{user?.name}{user && ` · ${roleLabels[user.role]}`}</p>
              {user?.role !== 'SUPERADMIN' && tenant?.plan === 'BETA_FREE' && <p className="truncate text-xs text-ink-500">Plano Beta Gratuito</p>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {user?.role !== 'SUPERADMIN' && <FeedbackButton />}
            <Button className="px-3 sm:px-4" onClick={signOut} variant="secondary">
              <LogOut aria-hidden="true" size={16} />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </header>
        {meQuery.error && !(meQuery.error instanceof ApiError && meQuery.error.status === 401) && (
          <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-danger sm:px-6 lg:px-8">
            <span>Não foi possível actualizar os dados da sessão.</span>
            <Button className="min-h-8 px-3 py-1" onClick={() => void meQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        )}
        <main className="mx-auto w-full min-w-0 max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function HomeRedirect() {
  const user = useSessionStore((state) => state.user)
  if (user?.role === 'SUPERADMIN') {
    return <Navigate replace to="/app/platform" />
  }
  if (user?.role === 'ATTENDANT') {
    return <Navigate replace to="/app/restaurant" />
  }
  if (user?.role === 'CASHIER') {
    return <Navigate replace to="/app/pos" />
  }
  return <Navigate replace to="/app/dashboard" />
}
