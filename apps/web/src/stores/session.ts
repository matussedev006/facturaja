import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { BusinessType, Role } from '@/lib/format'

export interface SessionUser {
  id: string
  name: string
  email: string
  role: Role
}

export interface SessionTenant {
  id: string
  name: string
  nuit: string
  businessType: BusinessType
  plan?: string
  planStatus?: 'ACTIVE' | 'SUSPENDED'
}

interface SessionState {
  token: string | null
  user: SessionUser | null
  tenant: SessionTenant | null
  setSession: (session: { token: string; user: SessionUser; tenant: SessionTenant }) => void
  refreshIdentity: (identity: { user: SessionUser; tenant: Omit<SessionTenant, 'id'> }) => void
  clearSession: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      tenant: null,
      setSession: (session) => set(session),
      refreshIdentity: (identity) => set((state) => ({
        user: identity.user,
        tenant: state.tenant ? { ...state.tenant, ...identity.tenant } : null,
      })),
      clearSession: () => set({ token: null, user: null, tenant: null }),
    }),
    {
      name: 'facturaja-session',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ token, user, tenant }) => ({ token, user, tenant }),
    },
  ),
)
