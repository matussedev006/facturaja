import logoUrl from '@/assets/logo-facturaja.png'

export function BrandMark({ className }: { className: string }) {
  return <img alt="Logotipo FacturaJá" className={className} src={logoUrl} />
}
