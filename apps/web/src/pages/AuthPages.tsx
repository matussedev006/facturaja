import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, LoaderCircle } from 'lucide-react'
import { ApiError, api } from '@/lib/api'
import { businessTypeLabels, roleLabels, type BusinessType } from '@/lib/format'
import { demoAccounts, demoPassword } from '@/lib/demo-accounts'
import { useSessionStore, type SessionTenant, type SessionUser } from '@/stores/session'
import { useToastStore } from '@/stores/toast'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/BrandMark'
import { ContactDetails } from '@/components/ContactDetails'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

interface LoginResponse {
  token: string
  user: SessionUser
  tenant: SessionTenant
}

interface ApiFieldError {
  error: string
  fields: Record<string, string>
}

interface VerificationResponse {
  message: string
  token?: string
  user?: SessionUser
  tenant?: SessionTenant
}

const businessOptions: Array<{
  value: BusinessType
  description: string
}> = [
  { value: 'RETAIL', description: 'Vendas, produção, matérias-primas e controlo de stock.' },
  { value: 'RESTAURANT', description: 'Mesas, comandas, cozinha e pagamentos.' },
  { value: 'SERVICES', description: 'Serviços, clientes e ordens de serviço.' },
  { value: 'PHARMACY', description: 'Medicamentos, lotes e controlo de validade.' },
  { value: 'CREDIT', description: 'Clientes, crédito, empréstimos e cobranças.' },
]

function messageFromError(error: unknown): ApiFieldError {
  if (error instanceof ApiError) {
    const fields: Record<string, string> = {}
    for (const detail of error.details ?? []) {
      if (detail.path && !fields[detail.path]) fields[detail.path] = detail.message
    }
    return { error: error.message, fields }
  }
  return { error: 'Não foi possível concluir o pedido. Tente novamente.', fields: {} }
}

function AuthFrame({
  title,
  subtitle,
  showContactDetails = false,
  children,
}: {
  title: string
  subtitle: string
  showContactDetails?: boolean
  children: React.ReactNode
}) {
  return (
    <main className="min-h-screen bg-ink-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-lg">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-800" to="/">
          <ArrowLeft aria-hidden="true" size={16} /> Voltar ao início
        </Link>
        <Card className="mt-6 p-6 sm:p-8">
          <Link className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink-900" to="/">
            <BrandMark className="size-10 rounded-lg object-cover" />
            FacturaJá
          </Link>
          <h1 className="mt-7 text-2xl font-bold tracking-tight text-ink-900">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-ink-600">{subtitle}</p>
          {children}
          {showContactDetails && (
            <footer className="mt-8 grid gap-3 border-t border-ink-200 pt-5">
              <h2 className="text-sm font-semibold text-ink-900">Contactos FacturaJá</h2>
              <ContactDetails />
            </footer>
          )}
        </Card>
      </div>
    </main>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setSession = useSessionStore((state) => state.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError('')
    setFieldErrors({})
    setSubmitting(true)
    try {
      const session = await api<LoginResponse>('/api/auth/login', {
        method: 'POST',
        authenticated: false,
        body: { email: loginEmail, password: loginPassword },
      })
      queryClient.clear()
      setSession(session)
      navigate('/app', { replace: true })
    } catch (requestError) {
      const parsed = messageFromError(requestError)
      setError(parsed.error)
      setFieldErrors(parsed.fields)
      if (
        requestError instanceof ApiError &&
        (requestError.status === 401 || requestError.status === 400) &&
        parsed.error.toLowerCase().includes('confirmada')
      ) {
        navigate('/verificar', { replace: true, state: { email: loginEmail } })
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitLogin(email, password)
  }

  return (
    <AuthFrame title="Entrar na sua conta" subtitle="Aceda à gestão comercial da sua empresa.">
      <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
        {error && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <Input
          autoComplete="email"
          error={fieldErrors.email}
          label="E-mail"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
        <Input
          autoComplete="current-password"
          error={fieldErrors.password}
          label="Palavra-passe"
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
        <Button className="mt-1" disabled={submitting} fullWidth type="submit">
          {submitting && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
          Entrar
        </Button>
        <p className="text-center text-sm text-ink-600">
          Ainda não tem conta? <Link className="font-semibold text-brand-800 hover:underline" to="/registar">Criar empresa</Link>
        </p>
      </form>

      {import.meta.env.VITE_SHOW_DEMO === 'true' && (
        <section aria-labelledby="demo-heading" className="mt-8 border-t border-ink-200 pt-6">
          <h2 className="text-base font-semibold text-ink-900" id="demo-heading">Contas de demonstração</h2>
          <p className="mt-1 text-xs leading-5 text-ink-500">Aceda com um clique às empresas de demonstração.</p>
          <ul className="mt-4 divide-y divide-ink-100">
            {demoAccounts.map((account) => (
              <li className="flex items-center justify-between gap-3 py-3" key={`${account.businessType}-${account.role}`}>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-800">{businessTypeLabels[account.businessType]} · {roleLabels[account.role]}</p>
                  <p className="truncate text-xs text-ink-500">{account.email}</p>
                </div>
                <Button
                  className="shrink-0 px-3"
                  disabled={submitting}
                  onClick={() => void submitLogin(account.email, demoPassword)}
                  variant="secondary"
                >
                  Entrar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AuthFrame>
  )
}

export function VerifyEmailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const setSession = useSessionStore((state) => state.setSession)
  const showToast = useToastStore((state) => state.show)
  const locationEmail =
    typeof (location.state as { email?: unknown } | null)?.email === 'string'
      ? (location.state as { email: string }).email
      : ''
  const [email, setEmail] = useState(locationEmail)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    if (!/^\d{6}$/.test(code)) {
      setFieldErrors({ code: 'Introduza exactamente 6 dígitos.' })
      return
    }

    setSubmitting(true)
    try {
      const result = await api<VerificationResponse>('/api/auth/verify', {
        method: 'POST',
        authenticated: false,
        body: { email, code },
      })
      if (result.token && result.user && result.tenant) {
        queryClient.clear()
        setSession({ token: result.token, user: result.user, tenant: result.tenant })
        showToast({
          title: 'E-mail confirmado',
          description: 'A sua conta foi confirmada com sucesso.',
          variant: 'success',
        })
        navigate('/app', { replace: true })
      } else {
        showToast({
          title: 'E-mail confirmado',
          description: result.message,
          variant: 'success',
        })
        navigate('/entrar', { replace: true })
      }
    } catch (requestError) {
      const parsed = messageFromError(requestError)
      setError(parsed.error)
      setFieldErrors(parsed.fields)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    setError('')
    setFieldErrors({})
    if (!email) {
      setFieldErrors({ email: 'Introduza o seu e-mail.' })
      return
    }

    setResending(true)
    try {
      const result = await api<{ message: string }>('/api/auth/resend-verification', {
        method: 'POST',
        authenticated: false,
        body: { email },
      })
      showToast({
        title: 'Novo código solicitado',
        description: result.message,
        variant: 'success',
      })
    } catch (requestError) {
      const parsed = messageFromError(requestError)
      setError(parsed.error)
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthFrame title="Confirmar o seu e-mail" subtitle="Introduza o código de 6 dígitos enviado para o seu e-mail.">
      <form className="mt-6 grid gap-4" onSubmit={handleVerify}>
        {error && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <Input
          autoComplete="email"
          error={fieldErrors.email}
          label="E-mail"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
        <Input
          autoComplete="one-time-code"
          error={fieldErrors.code}
          hint="O código expira 15 minutos após o envio."
          inputMode="numeric"
          label="Código de confirmação"
          maxLength={6}
          name="code"
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          pattern="[0-9]{6}"
          placeholder="000000"
          required
          value={code}
        />
        <Button className="mt-1" disabled={submitting} fullWidth type="submit">
          {submitting && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
          Confirmar conta
        </Button>
        <Button disabled={resending || submitting} onClick={() => void handleResend()} type="button" variant="secondary" fullWidth>
          {resending ? 'A enviar novo código…' : 'Reenviar código'}
        </Button>
        <p className="text-center text-sm text-ink-600">
          Já confirmou? <Link className="font-semibold text-brand-800 hover:underline" to="/entrar">Entrar</Link>
        </p>
      </form>
    </AuthFrame>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const showToast = useToastStore((state) => state.show)
  const [tenantName, setTenantName] = useState('')
  const [nuit, setNuit] = useState('')
  const [phone, setPhone] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [businessType, setBusinessType] = useState<BusinessType>('RETAIL')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    setSubmitting(true)
    try {
      await api<unknown>('/api/auth/register', {
        method: 'POST',
        authenticated: false,
        body: { tenantName, nuit, phone, businessType, adminName, adminEmail, adminPassword },
      })
      showToast({
        title: 'Conta criada. Confirme o e-mail.',
        description: 'Introduza o código de 6 dígitos enviado para o seu e-mail.',
        variant: 'success',
      })
      navigate('/verificar', { replace: true, state: { email: adminEmail } })
    } catch (requestError) {
      const parsed = messageFromError(requestError)
      setError(parsed.error)
      setFieldErrors(parsed.fields)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFrame showContactDetails title="Criar conta da empresa" subtitle="Registe a empresa e comece a organizar a sua operação.">
      <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
        {error && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
        <Input autoComplete="organization" error={fieldErrors.tenantName} label="Nome da empresa" name="tenantName" onChange={(event) => setTenantName(event.target.value)} required value={tenantName} />
        <Input
          autoComplete="off"
          error={fieldErrors.nuit}
          inputMode="numeric"
          label="NUIT"
          maxLength={9}
          name="nuit"
          onChange={(event) => setNuit(event.target.value.replace(/\D/g, '').slice(0, 9))}
          pattern="[0-9]{9}"
          placeholder="9 dígitos"
          required
          value={nuit}
        />
        <Input autoComplete="tel" error={fieldErrors.phone} label="Telefone da empresa" name="phone" onChange={(event) => setPhone(event.target.value)} required type="tel" value={phone} />
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium text-ink-700">Tipo de negócio</legend>
          {businessOptions.map((option) => (
            <label
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${businessType === option.value ? 'border-brand-600 bg-brand-50' : 'border-ink-200 hover:bg-ink-50'}`}
              key={option.value}
            >
              <input
                checked={businessType === option.value}
                className="mt-1 accent-brand-700"
                name="businessType"
                onChange={() => setBusinessType(option.value)}
                type="radio"
                value={option.value}
              />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-ink-800">{businessTypeLabels[option.value]}</span>
                <span className="mt-0.5 block text-xs leading-5 text-ink-500">{option.description}</span>
              </span>
              {businessType === option.value && <Check aria-hidden="true" className="mt-0.5 text-brand-700" size={17} />}
            </label>
          ))}
        </fieldset>
        {fieldErrors.businessType && <p className="-mt-2 text-xs text-danger">{fieldErrors.businessType}</p>}
        <div className="grid gap-4 border-t border-ink-100 pt-4 sm:grid-cols-2">
          <Input autoComplete="name" error={fieldErrors.adminName} label="Nome do responsável" name="adminName" onChange={(event) => setAdminName(event.target.value)} required value={adminName} />
          <Input autoComplete="email" error={fieldErrors.adminEmail} label="E-mail" name="adminEmail" onChange={(event) => setAdminEmail(event.target.value)} required type="email" value={adminEmail} />
        </div>
        <Input
          autoComplete="new-password"
          error={fieldErrors.adminPassword}
          hint="Mínimo de 8 caracteres."
          label="Palavra-passe"
          minLength={8}
          name="adminPassword"
          onChange={(event) => setAdminPassword(event.target.value)}
          required
          type="password"
          value={adminPassword}
        />
        <Button className="mt-1" disabled={submitting} fullWidth type="submit">
          {submitting && <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />}
          Criar conta
        </Button>
        <p className="text-center text-sm text-ink-600">
          Já tem conta? <Link className="font-semibold text-brand-800 hover:underline" to="/entrar">Entrar</Link>
        </p>
      </form>
    </AuthFrame>
  )
}
