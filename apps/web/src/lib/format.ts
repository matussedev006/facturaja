export type Role = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'ATTENDANT' | 'SUPERADMIN'
export type BusinessType = 'RETAIL' | 'RESTAURANT' | 'SERVICES' | 'PHARMACY' | 'CREDIT'
export type PaymentMethod = 'CASH' | 'MPESA' | 'EMOLA' | 'POS_CARD' | 'BANK_TRANSFER' | 'CREDIT_ACCOUNT'
export type ProductPurpose = 'RESALE' | 'FINISHED' | 'RAW_MATERIAL'
export type ProductUnit = 'UNIT' | 'BOX' | 'PACK' | 'BAG' | 'KG' | 'GRAM' | 'LITER' | 'METER'

export const productPurposeLabels: Record<ProductPurpose, string> = {
  RESALE: 'Produto de revenda',
  FINISHED: 'Produto final',
  RAW_MATERIAL: 'Insumo / matéria-prima',
}

export const productUnitLabels: Record<ProductUnit, string> = {
  UNIT: 'Unidade',
  BOX: 'Caixa',
  PACK: 'Pacote',
  BAG: 'Saco',
  KG: 'Kg',
  GRAM: 'Grama',
  LITER: 'Litro',
  METER: 'Metro',
}

export const productUnitShortLabels: Record<ProductUnit, string> = {
  UNIT: 'un.',
  BOX: 'caixa',
  PACK: 'pacote',
  BAG: 'saco',
  KG: 'kg',
  GRAM: 'g',
  LITER: 'L',
  METER: 'm',
}

export const productUnitSteps: Record<ProductUnit, string> = {
  UNIT: '1',
  BOX: '1',
  PACK: '1',
  BAG: '1',
  KG: '0.05',
  GRAM: '1',
  LITER: '0.1',
  METER: '0.1',
}

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrador',
  MANAGER: 'Gestor',
  CASHIER: 'Caixa',
  ATTENDANT: 'Atendente',
  SUPERADMIN: 'Superadministrador da plataforma',
}

export const businessTypeLabels: Record<BusinessType, string> = {
  RETAIL: 'Retalho',
  RESTAURANT: 'Restauração',
  SERVICES: 'Serviços',
  PHARMACY: 'Farmácia',
  CREDIT: 'Microcrédito',
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH: 'Numerário',
  MPESA: 'M-Pesa',
  EMOLA: 'e-Mola',
  POS_CARD: 'Cartão POS',
  BANK_TRANSFER: 'Transferência bancária',
  CREDIT_ACCOUNT: 'Fiado',
}

function toNumber(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export function formatMoney(value: number | string | null | undefined): string {
  const amount = toNumber(value)
  if (amount === undefined) return '—'
  const formattedAmount = new Intl.NumberFormat('pt-MZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
  return `${formattedAmount} MT`
}

export function formatQty(value: number | string | null | undefined): string {
  const quantity = toNumber(value)
  if (quantity === undefined) return '—'
  return new Intl.NumberFormat('pt-MZ', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(quantity)
}

function formatDateValue(value: string | Date | null | undefined, withTime: boolean): string {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-MZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const } : {}),
  }).format(date)
}

export function formatDate(value: string | Date | null | undefined): string {
  return formatDateValue(value, false)
}

export function formatDateTime(value: string | Date | null | undefined): string {
  return formatDateValue(value, true)
}
