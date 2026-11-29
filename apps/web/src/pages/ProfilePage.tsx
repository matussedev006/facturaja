import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { ApiError, api } from '@/lib/api'
import { businessTypeLabels, type BusinessType } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface ProfileResponse {
  user: { id: string; name: string; email: string }
  tenant: {
    name: string
    nuit: string
    businessType: BusinessType
    phone: string
    address: string | null
  }
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

export function ProfilePage() {
  const queryClient = useQueryClient()
  const user = useSessionStore((state) => state.user)
  const role = user?.role
  const [name, setName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const profileQuery = useQuery({
    queryKey: ['auth', 'me', user?.id],
    queryFn: () => api<ProfileResponse>('/api/auth/me'),
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (!profileQuery.data) return
    setName(profileQuery.data.user.name)
    setCompanyName(profileQuery.data.tenant.name)
    setPhone(profileQuery.data.tenant.phone)
    setAddress(profileQuery.data.tenant.address ?? '')
  }, [profileQuery.data])

  const refreshProfile = async () => {
    setSuccessMessage('Alterações guardadas com sucesso.')
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me', user?.id] })
  }

  const updateUserMutation = useMutation({
    mutationFn: () => api('/api/auth/profile', {
      method: 'PATCH',
      body: { name: name.trim() },
    }),
    onSuccess: refreshProfile,
  })

  const updateCompanyMutation = useMutation({
    mutationFn: () => api('/api/tenant/profile', {
      method: 'PATCH',
      body: {
        name: companyName.trim(),
        phone: phone.trim(),
        address: address.trim() || null,
      },
    }),
    onSuccess: refreshProfile,
  })

  const changePasswordMutation = useMutation({
    mutationFn: () => api('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
    onSuccess: async () => {
      setCurrentPassword('')
      setNewPassword('')
      await refreshProfile()
    },
  })

  function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSuccessMessage('')
    updateUserMutation.mutate()
  }

  function submitCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSuccessMessage('')
    updateCompanyMutation.mutate()
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSuccessMessage('')
    changePasswordMutation.mutate()
  }

  if (profileQuery.isPending) {
    return <Card className="p-6"><Skeleton lines={6} /></Card>
  }
  if (profileQuery.error || !profileQuery.data) {
    return (
      <div aria-live="polite" className="grid justify-items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
        <p>{errorMessage(profileQuery.error)}</p>
        <Button onClick={() => void profileQuery.refetch()} variant="secondary">Tentar novamente</Button>
      </div>
    )
  }

  const profile = profileQuery.data
  const updateError = updateUserMutation.error || updateCompanyMutation.error || changePasswordMutation.error

  return (
    <div className="grid gap-5">
      <PageHeader description="Actualize os seus dados pessoais e os dados de contacto da empresa." title="Perfil e empresa" />
      {successMessage && <p aria-live="polite" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{successMessage}</p>}
      {updateError && <p aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{errorMessage(updateError)}</p>}

      <Card>
        <h2 className="font-semibold text-ink-900">Dados pessoais</h2>
        <p className="mt-1 text-sm text-ink-500">A palavra-passe actual é necessária para definir uma nova.</p>
        <form className="mt-5 grid gap-4 sm:max-w-xl" onSubmit={submitUser}>
          <Input label="Nome" name="name" onChange={(event) => setName(event.target.value)} required value={name} />
          <Input label="E-mail" name="email" readOnly value={profile.user.email} />
          <Button className="sm:justify-self-start" disabled={updateUserMutation.isPending} type="submit">
            {updateUserMutation.isPending ? 'A guardar…' : 'Guardar nome'}
          </Button>
        </form>
        <form className="mt-6 grid gap-4 border-t border-ink-100 pt-5 sm:max-w-xl" onSubmit={submitPassword}>
          <Input autoComplete="current-password" label="Palavra-passe actual" minLength={1} name="currentPassword" onChange={(event) => setCurrentPassword(event.target.value)} required type="password" value={currentPassword} />
          <Input autoComplete="new-password" hint="Use pelo menos 8 caracteres." label="Nova palavra-passe" minLength={8} name="newPassword" onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} />
          <Button className="sm:justify-self-start" disabled={changePasswordMutation.isPending} type="submit" variant="secondary">
            {changePasswordMutation.isPending ? 'A actualizar…' : 'Alterar palavra-passe'}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="font-semibold text-ink-900">Dados da empresa</h2>
        <p className="mt-1 text-sm text-ink-500">O NUIT e o tipo de negócio não podem ser alterados nesta secção.</p>
        {role === 'ADMIN' ? (
          <form className="mt-5 grid gap-4 sm:max-w-xl" onSubmit={submitCompany}>
            <Input label="Nome comercial" name="companyName" onChange={(event) => setCompanyName(event.target.value)} required value={companyName} />
            <Input label="NUIT" name="nuit" readOnly value={profile.tenant.nuit} />
            <Input label="Tipo de negócio" name="businessType" readOnly value={businessTypeLabels[profile.tenant.businessType]} />
            <Input label="Telefone" name="phone" onChange={(event) => setPhone(event.target.value)} required value={phone} />
            <Input label="Endereço / dados de facturação" name="address" onChange={(event) => setAddress(event.target.value)} value={address} />
            <Button className="sm:justify-self-start" disabled={updateCompanyMutation.isPending} type="submit">
              {updateCompanyMutation.isPending ? 'A guardar…' : 'Guardar dados da empresa'}
            </Button>
          </form>
        ) : (
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-500">Nome comercial</dt><dd className="mt-1 font-medium text-ink-900">{profile.tenant.name}</dd></div>
            <div><dt className="text-ink-500">NUIT</dt><dd className="mt-1 font-medium text-ink-900">{profile.tenant.nuit}</dd></div>
            <div><dt className="text-ink-500">Telefone</dt><dd className="mt-1 font-medium text-ink-900">{profile.tenant.phone}</dd></div>
            <div><dt className="text-ink-500">Endereço / dados de facturação</dt><dd className="mt-1 font-medium text-ink-900">{profile.tenant.address || '—'}</dd></div>
          </dl>
        )}
      </Card>
    </div>
  )
}
