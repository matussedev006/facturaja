import { useState, type FormEvent } from 'react'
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
import { formatDate, roleLabels, type Role } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface TeamMember {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt: string
}

interface TeamForm {
  name: string
  email: string
  password: string
  role: Role
  isActive: boolean
}

const emptyForm: TeamForm = {
  name: '',
  email: '',
  password: '',
  role: 'CASHIER',
  isActive: true,
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

export function TeamPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const businessType = useSessionStore((state) => state.tenant?.businessType)
  const currentUserId = useSessionStore((state) => state.user?.id)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
  const [form, setForm] = useState<TeamForm>(emptyForm)
  const [formError, setFormError] = useState('')

  const roles: Role[] = businessType === 'RESTAURANT'
    ? ['MANAGER', 'CASHIER', 'ATTENDANT']
    : ['MANAGER', 'CASHIER']

  const usersQuery = useQuery({
    queryKey: ['users', tenantId, 'team'],
    queryFn: () => api<TeamMember[]>('/api/users'),
  })

  const refreshUsers = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users', tenantId] }),
      queryClient.invalidateQueries({ queryKey: ['sales', tenantId] }),
      queryClient.invalidateQueries({ queryKey: ['cash', tenantId] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'stock-movements'] }),
    ])
  }

  const createMutation = useMutation({
    mutationFn: () => api<TeamMember>('/api/users', {
      method: 'POST',
      body: {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      },
    }),
    onSuccess: async () => {
      setDialogOpen(false)
      setFormError('')
      await refreshUsers()
    },
    onError: (error) => setFormError(errorMessage(error)),
  })

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editingMember) throw new Error('Seleccione um funcionário para editar.')
      return api<TeamMember>(`/api/users/${editingMember.id}`, {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          ...(editingMember.id !== currentUserId
            ? { role: form.role, isActive: form.isActive }
            : {}),
        },
      })
    },
    onSuccess: async () => {
      setDialogOpen(false)
      setEditingMember(null)
      setFormError('')
      await refreshUsers()
    },
    onError: (error) => setFormError(errorMessage(error)),
  })

  function openCreate() {
    setEditingMember(null)
    setForm({ ...emptyForm, role: roles[0] ?? 'CASHIER' })
    setFormError('')
    setDialogOpen(true)
  }

  function openEdit(member: TeamMember) {
    setEditingMember(member)
    setForm({
      name: member.name,
      email: member.email,
      password: '',
      role: member.role,
      isActive: member.isActive,
    })
    setFormError('')
    setDialogOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    if (editingMember) updateMutation.mutate()
    else createMutation.mutate()
  }

  const users = usersQuery.data ?? []
  const saving = createMutation.isPending || updateMutation.isPending

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={<Button onClick={openCreate}><Plus aria-hidden="true" size={16} /> Adicionar funcionário</Button>}
        description="Gira os acessos e as funções dos funcionários da sua empresa."
        title="Equipa"
      />
      {usersQuery.error && (
        <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          <span>{errorMessage(usersQuery.error)}</span>
          <Button onClick={() => void usersQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      )}
      <Card className="p-0 shadow-none">
        {usersQuery.isPending ? (
          <div className="p-5"><Skeleton lines={5} /></div>
        ) : users.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Funcionário</TableHead>
                <TableHead>Função</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Data de registo</TableHead>
                <TableHead className="text-right">Acções</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <span className="block font-medium text-ink-900">{member.name}{member.id === currentUserId ? ' (a sua conta)' : ''}</span>
                    <span className="text-xs text-ink-500">{member.email}</span>
                  </TableCell>
                  <TableCell>{roleLabels[member.role]}</TableCell>
                  <TableCell><Badge variant={member.isActive ? 'success' : 'neutral'}>{member.isActive ? 'Activo' : 'Inactivo'}</Badge></TableCell>
                  <TableCell>{formatDate(member.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button onClick={() => openEdit(member)} variant="secondary">Editar</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            action={<Button onClick={openCreate}><Plus aria-hidden="true" size={16} /> Adicionar funcionário</Button>}
            description="Registe a primeira conta de funcionário para a sua empresa."
            title="Ainda não tem funcionários"
          />
        )}
      </Card>

      <Modal
        footer={(
          <div className="flex justify-end gap-2">
            <Button onClick={() => setDialogOpen(false)} variant="secondary">Cancelar</Button>
            <Button disabled={saving} form="team-form" type="submit">{saving ? 'A guardar…' : 'Guardar'}</Button>
          </div>
        )}
        onClose={() => setDialogOpen(false)}
        open={dialogOpen}
        title={editingMember ? 'Editar funcionário' : 'Adicionar funcionário'}
      >
        <form className="grid gap-4" id="team-form" onSubmit={submit}>
          <Input label="Nome" name="name" onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required value={form.name} />
          {!editingMember && (
            <>
              <Input autoComplete="email" label="E-mail" name="email" onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required type="email" value={form.email} />
              <Input autoComplete="new-password" hint="O funcionário poderá alterar a palavra-passe depois de iniciar sessão." label="Palavra-passe inicial" minLength={8} name="password" onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} required type="password" value={form.password} />
            </>
          )}
          {editingMember?.id === currentUserId ? (
            <p className="rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm text-ink-600">O seu cargo e o acesso à sua própria conta não podem ser alterados nesta página.</p>
          ) : (
            <Select label="Função" name="role" onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as Role }))} value={form.role}>
              {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
            </Select>
          )}
          {editingMember && editingMember.id !== currentUserId && (
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} type="checkbox" />
              Acesso activo
            </label>
          )}
          {editingMember && <p className="text-xs text-ink-500">Os registos de vendas, caixa e stock são preservados mesmo quando o acesso é desactivado.</p>}
          {formError && <p aria-live="polite" className="text-sm text-danger">{formError}</p>}
        </form>
      </Modal>
    </div>
  )
}
