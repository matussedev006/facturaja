import type { BusinessType, Role } from '@/lib/format'

export interface DemoAccount {
  businessType: BusinessType
  role: Role
  email: string
}

export const demoAccounts: DemoAccount[] = [
  { businessType: 'RETAIL', role: 'ADMIN', email: 'admin.retalho@demo.facturaja.test' },
  { businessType: 'RETAIL', role: 'CASHIER', email: 'cashier.retalho@demo.facturaja.test' },
  { businessType: 'RESTAURANT', role: 'ADMIN', email: 'admin.restaurante@demo.facturaja.test' },
  { businessType: 'RESTAURANT', role: 'MANAGER', email: 'manager.restaurante@demo.facturaja.test' },
  { businessType: 'RESTAURANT', role: 'CASHIER', email: 'cashier.restaurante@demo.facturaja.test' },
  { businessType: 'RESTAURANT', role: 'ATTENDANT', email: 'attendant.restaurante@demo.facturaja.test' },
  { businessType: 'SERVICES', role: 'ADMIN', email: 'admin.servicos@demo.facturaja.test' },
  { businessType: 'SERVICES', role: 'CASHIER', email: 'cashier.servicos@demo.facturaja.test' },
  { businessType: 'PHARMACY', role: 'ADMIN', email: 'admin.farmacia@demo.facturaja.test' },
  { businessType: 'PHARMACY', role: 'CASHIER', email: 'cashier.farmacia@demo.facturaja.test' },
  { businessType: 'CREDIT', role: 'ADMIN', email: 'admin.microcredito@demo.facturaja.test' },
  { businessType: 'CREDIT', role: 'CASHIER', email: 'cashier.microcredito@demo.facturaja.test' },
]

export const demoPassword = 'Demo@2026'
