import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Minus, Plus, Printer, Search, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/BrandMark'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ApiError, api } from '@/lib/api'
import {
  formatDateTime,
  formatMoney,
  paymentMethodLabels,
  productUnitShortLabels,
  productUnitSteps,
  type PaymentMethod,
  type ProductPurpose,
  type ProductUnit,
} from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface Product {
  id: string
  name: string
  barcode: string | null
  price: string
  stockQty: string
  isService: boolean
  purpose: ProductPurpose
  unit: ProductUnit
  category?: { name: string }
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface CashStatusResponse {
  isOpen: boolean
  register: { id: string } | null
}

interface Customer {
  id: string
  name: string
  nuit: string | null
  phone: string | null
  balance: string
  creditLimit: string
}

interface SaleItemResponse {
  id: string
  productId: string
  quantity: string
  unitPrice: string
  total: string
}

interface SaleResponse {
  id: string
  totalAmount: string
  discount: string
  paymentMethod: PaymentMethod
  createdAt: string
  items: SaleItemResponse[]
}

interface CartLine {
  product: Product
  quantity: string
}

interface ReceiptData {
  sale: SaleResponse
  items: CartLine[]
  tenantName: string
  nuit: string
  operatorName: string
}

function apiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir a operação. Tente novamente.'
  if (/stock|lotes válidos|insuficientes/i.test(error.message)) return `Stock insuficiente: ${error.message}`
  if (/limite de crédito/i.test(error.message)) return 'Esta venda excede o limite de crédito disponível do cliente.'
  return error.message
}

function amountToCents(amount: string): bigint {
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(amount.trim())
  if (!match) return 0n
  const whole = BigInt(match[2] || '0')
  const fraction = BigInt((match[3] || '').padEnd(2, '0').slice(0, 2) || '0')
  const cents = whole * 100n + fraction
  return match[1] ? -cents : cents
}

function centsToAmount(cents: bigint): string {
  const negative = cents < 0n
  const absolute = negative ? -cents : cents
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`
}

function quantityToThousandths(quantity: string): bigint {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(quantity.trim())
  if (!match) return 0n
  const fraction = (match[2] ?? '').padEnd(3, '0').slice(0, 3)
  return BigInt(match[1] || '0') * 1000n + BigInt(fraction || '0')
}

function quantityIsValid(quantity: string): boolean {
  return /^\d+(?:\.\d{1,3})?$/.test(quantity.trim()) && quantityToThousandths(quantity) > 0n
}

function thousandthsToQuantity(quantity: bigint): string {
  const whole = quantity / 1000n
  const fraction = String(quantity % 1000n).padStart(3, '0').replace(/0+$/, '')
  return fraction ? `${whole}.${fraction}` : String(whole)
}

function lineAmountCents(price: string, quantity: string): bigint {
  const amount = amountToCents(price) * quantityToThousandths(quantity)
  return (amount + 500n) / 1000n
}

const paymentMethods: PaymentMethod[] = ['CASH', 'MPESA', 'EMOLA', 'POS_CARD', 'BANK_TRANSFER', 'CREDIT_ACCOUNT']

export function PosPage() {
  const queryClient = useQueryClient()
  const searchRef = useRef<HTMLInputElement>(null)
  const user = useSessionStore((state) => state.user)
  const tenant = useSessionStore((state) => state.tenant)
  const tenantId = tenant?.id
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [cart, setCart] = useState<CartLine[]>([])
  const [discount, setDiscount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [customerId, setCustomerId] = useState('')
  const [amountReceived, setAmountReceived] = useState('')
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)
  const discountAllowed = user?.role === 'ADMIN' || user?.role === 'MANAGER'

  const cashQuery = useQuery({
    queryKey: ['cash', tenantId, 'status'],
    queryFn: () => api<CashStatusResponse>('/api/cash/status'),
  })

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    searchRef.current?.focus()
  }, [cashQuery.data?.isOpen])

  const productsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'products', debouncedSearch, page],
    queryFn: () => api<PageResult<Product>>(`/api/catalog/products?page=${page}&limit=10&excludePurpose=RAW_MATERIAL${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ''}`),
    enabled: cashQuery.data?.isOpen === true,
  })

  const customersQuery = useQuery({
    queryKey: ['customers', tenantId, 'pos'],
    queryFn: () => api<PageResult<Customer>>('/api/customers?page=1&limit=100'),
    enabled: paymentMethod === 'CREDIT_ACCOUNT',
  })

  const subtotalCents = useMemo(
    () => cart.reduce((sum, line) => sum + lineAmountCents(line.product.price, line.quantity), 0n),
    [cart],
  )
  const requestedDiscountCents = discountAllowed ? amountToCents(discount || '0') : 0n
  const discountCents = requestedDiscountCents < 0n
    ? 0n
    : requestedDiscountCents > subtotalCents ? subtotalCents : requestedDiscountCents
  const totalCents = subtotalCents - discountCents
  const receivedCents = amountToCents(amountReceived || '0')
  const changeCents = paymentMethod === 'CASH' && receivedCents > totalCents ? receivedCents - totalCents : 0n

  const saleMutation = useMutation({
    mutationFn: () => api<SaleResponse>('/api/sales', {
      method: 'POST',
      body: {
        cashRegisterId: cashQuery.data?.register?.id,
        items: cart.map(({ product, quantity }) => ({ productId: product.id, quantity: Number(quantity) })),
        paymentMethod,
        ...(paymentMethod === 'CREDIT_ACCOUNT' ? { customerId } : {}),
        ...(discountAllowed && discountCents > 0n ? { discount: centsToAmount(discountCents) } : {}),
      },
    }),
    onSuccess: async (sale) => {
      setReceipt({
        sale,
        items: cart,
        tenantName: tenant?.name ?? '',
        nuit: tenant?.nuit ?? '',
        operatorName: user?.name ?? '',
      })
      setCart([])
      setDiscount('')
      setAmountReceived('')
      setCustomerId('')
      setError('')
      setPage(1)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'products'] }),
        queryClient.invalidateQueries({ queryKey: ['cash', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['sales', tenantId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', tenantId] }),
      ])
    },
    onError: (requestError) => setError(apiErrorMessage(requestError)),
  })

  const addToCart = useCallback((product: Product) => {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      const step = quantityToThousandths(productUnitSteps[product.unit])
      if (existing) {
        return current.map((line) => line.product.id === product.id
          ? { ...line, quantity: thousandthsToQuantity(quantityToThousandths(line.quantity) + step) }
          : line)
      }
      return [...current, { product, quantity: '1' }]
    })
    setError('')
    setSearch('')
    setDebouncedSearch('')
    setPage(1)
    searchRef.current?.focus()
  }, [])

  async function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || !search.trim()) return
    event.preventDefault()
    try {
      const matches = await api<PageResult<Product>>(`/api/catalog/products?page=1&limit=100&excludePurpose=RAW_MATERIAL&search=${encodeURIComponent(search.trim())}`)
      const exactBarcode = matches.data.find((product) => product.barcode === search.trim() && product.purpose !== 'RAW_MATERIAL')
      if (exactBarcode) addToCart(exactBarcode)
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    }
  }

  function updateQuantity(productId: string, changeBy: -1 | 1) {
    setCart((current) => current
      .map((line) => line.product.id === productId
        ? {
            ...line,
            quantity: thousandthsToQuantity(
              quantityToThousandths(line.quantity) +
              BigInt(changeBy) * quantityToThousandths(productUnitSteps[line.product.unit]),
            ),
          }
        : line)
      .filter((line) => quantityToThousandths(line.quantity) > 0n))
  }

  function removeLine(productId: string) {
    setCart((current) => current.filter((line) => line.product.id !== productId))
  }

  function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    saleMutation.mutate()
  }

  useEffect(() => {
    function onShortcut(event: globalThis.KeyboardEvent) {
      if (event.key === 'F9') {
        event.preventDefault()
        if (cart.length > 0 && cashQuery.data?.isOpen && !saleMutation.isPending) {
          document.getElementById('pos-finalize')?.click()
        }
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [cart.length, cashQuery.data?.isOpen, saleMutation.isPending])

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    searchRef.current?.focus()
  }

  if (cashQuery.isPending) {
    return <Card className="p-6"><p className="text-sm text-ink-500">A verificar o caixa aberto…</p></Card>
  }
  if (cashQuery.error) {
    return (
      <div aria-live="polite" className="grid justify-items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
        <p>{apiErrorMessage(cashQuery.error)}</p>
        <Button onClick={() => void cashQuery.refetch()} variant="secondary">Tentar novamente</Button>
      </div>
    )
  }
  if (!cashQuery.data.isOpen || !cashQuery.data.register) {
    return (
      <div className="grid gap-6">
        <PageHeader description="Registe vendas e acompanhe o carrinho." title="Ponto de venda" />
        <Card className="mx-auto w-full max-w-xl">
          <EmptyState description="Para vender, abra primeiro um turno de caixa e indique o fundo de maneio." title="Não existe um turno de caixa aberto" />
          <Link className="mx-auto mt-2 inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800" to="/app/cash">
            Abrir caixa
          </Link>
        </Card>
      </div>
    )
  }

  const products = productsQuery.data?.data ?? []
  const meta = productsQuery.data?.meta
  const customers = customersQuery.data?.data ?? []

  return (
    <div className="grid gap-5">
      <PageHeader description="Pesquise produtos e conclua a venda no caixa aberto." title="Ponto de venda" />
      {error && <div aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <Card className="grid gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700" htmlFor="product-search">Pesquisar produto ou ler código de barras</label>
            <div className="relative">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={17} />
              <input
                autoComplete="off"
                className="min-h-11 w-full rounded-lg border border-ink-300 bg-white py-2 pl-10 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                id="product-search"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                onKeyDown={(event) => void handleSearchKeyDown(event)}
                placeholder="Nome ou código de barras"
                ref={searchRef}
                value={search}
              />
            </div>
          </div>
          {productsQuery.isPending ? (
            <p className="py-8 text-center text-sm text-ink-500">A carregar produtos…</p>
          ) : productsQuery.error ? (
            <div className="grid justify-items-center gap-3 py-8 text-center">
              <p aria-live="polite" className="text-sm text-danger">{apiErrorMessage(productsQuery.error)}</p>
              <Button onClick={() => void productsQuery.refetch()} variant="secondary">Tentar novamente</Button>
            </div>
          ) : products.length > 0 ? (
            <div className="grid gap-2">
              {products.map((product) => (
                <button
                  className="flex min-h-16 items-center justify-between gap-3 rounded-lg border border-ink-200 p-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-50"
                  key={product.id}
                  onClick={() => addToCart(product)}
                  type="button"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink-900">{product.name}</span>
                    <span className="mt-1 block truncate text-xs text-ink-500">{product.category?.name ?? 'Sem categoria'}{product.barcode ? ` · ${product.barcode}` : ''}{product.isService ? ' · Serviço' : ` · Stock ${product.stockQty} ${productUnitShortLabels[product.unit]}`}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-ink-900">{formatMoney(product.price)}</span>
                </button>
              ))}
              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-ink-100 pt-3">
                  <span className="text-xs text-ink-500">Página {meta.page} de {meta.totalPages} · {meta.total} produtos</span>
                  <div className="flex gap-2">
                    <Button disabled={page <= 1} onClick={() => changePage(page - 1)} variant="secondary">Anterior</Button>
                    <Button disabled={page >= meta.totalPages} onClick={() => changePage(page + 1)} variant="secondary">Seguinte</Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <EmptyState description={debouncedSearch ? 'Experimente outro nome ou código.' : 'Adicione produtos ao catálogo para começar a vender.'} title="Nenhum produto encontrado" />
          )}
        </Card>

        <Card className="grid gap-4 xl:sticky xl:top-4">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="font-semibold text-ink-900">Carrinho</h2><p className="mt-1 text-sm text-ink-500">{cart.length} artigos</p></div>
            <Badge variant="success">Caixa aberto</Badge>
          </div>
          {cart.length ? (
            <ul className="grid max-h-72 gap-3 overflow-y-auto border-y border-ink-100 py-3">
              {cart.map(({ product, quantity }) => (
                <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2" key={product.id}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900">{product.name}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{formatMoney(product.price)} × {quantity} {productUnitShortLabels[product.unit]}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button aria-label={`Diminuir quantidade de ${product.name}`} className="h-8 min-h-8 w-8 p-0" onClick={() => updateQuantity(product.id, -1)} variant="ghost"><Minus aria-hidden="true" size={15} /></Button>
                    <input
                      aria-label={`Quantidade de ${product.name}`}
                      className="h-8 w-20 rounded-md border border-ink-300 px-2 text-center text-sm tabular-nums"
                      min="0.001"
                      onChange={(event) => setCart((current) => current.map((line) => line.product.id === product.id ? { ...line, quantity: event.target.value } : line))}
                      step="0.001"
                      type="number"
                      value={quantity}
                    />
                    <Button aria-label={`Aumentar quantidade de ${product.name}`} className="h-8 min-h-8 w-8 p-0" onClick={() => updateQuantity(product.id, 1)} variant="ghost"><Plus aria-hidden="true" size={15} /></Button>
                    <Button aria-label={`Remover ${product.name}`} className="h-8 min-h-8 w-8 p-0 text-danger" onClick={() => removeLine(product.id)} variant="ghost"><Trash2 aria-hidden="true" size={15} /></Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState description="Seleccione produtos na lista para adicioná-los à venda." title="Carrinho vazio" />
          )}
          <form className="grid gap-4" onSubmit={submitSale}>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between text-ink-600"><span>Subtotal</span><span>{formatMoney(centsToAmount(subtotalCents))}</span></div>
              {discountAllowed && <Input label="Desconto (MT)" min="0" max={centsToAmount(subtotalCents)} name="discount" onChange={(event) => setDiscount(event.target.value)} step="0.01" type="number" value={discount} />}
              <div className="flex justify-between border-t border-ink-200 pt-3 text-base font-bold text-ink-900"><span>Total</span><span>{formatMoney(centsToAmount(totalCents))}</span></div>
            </div>
            <Select label="Método de pagamento" name="paymentMethod" onChange={(event) => {
              setPaymentMethod(event.target.value as PaymentMethod)
              setCustomerId('')
            }} value={paymentMethod}>
              {paymentMethods.map((method) => <option key={method} value={method}>{paymentMethodLabels[method]}</option>)}
            </Select>
            {paymentMethod === 'CREDIT_ACCOUNT' && (
              <Select label="Cliente para fiado" name="customerId" onChange={(event) => setCustomerId(event.target.value)} required value={customerId}>
                <option value="">Seleccione um cliente</option>
                {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · saldo {formatMoney(customer.balance)}</option>)}
              </Select>
            )}
            {paymentMethod === 'CASH' && (
              <>
                <Input label="Valor entregue (MT)" min={centsToAmount(totalCents)} name="amountReceived" onChange={(event) => setAmountReceived(event.target.value)} required step="0.01" type="number" value={amountReceived} />
                {receivedCents >= totalCents && <div className="flex justify-between text-sm font-medium text-brand-900"><span>Troco</span><span>{formatMoney(centsToAmount(changeCents))}</span></div>}
              </>
            )}
            <Button disabled={!cart.length || cart.some((line) => !quantityIsValid(line.quantity)) || saleMutation.isPending || (paymentMethod === 'CREDIT_ACCOUNT' && !customerId)} fullWidth id="pos-finalize" type="submit">
              {saleMutation.isPending ? 'A concluir…' : 'Concluir venda'}
              {!saleMutation.isPending && <span className="text-xs font-normal opacity-80">F9</span>}
            </Button>
          </form>
        </Card>
      </div>

      <Modal
        open={receipt !== null}
        onClose={() => setReceipt(null)}
        title="Venda concluída"
        footer={<div className="flex justify-end gap-2"><Button onClick={() => setReceipt(null)} variant="secondary">Fechar</Button><Button onClick={() => window.print()}><Printer aria-hidden="true" size={16} /> Imprimir</Button></div>}
      >
        {receipt && (
          <article className="receipt-print-area mx-auto max-w-sm text-sm text-ink-900" id="receipt-print-area">
            <header className="text-center">
              <BrandMark className="mx-auto mb-2 size-10 rounded-lg object-cover" />
              <h3 className="text-lg font-bold">{receipt.tenantName}</h3>
              <p className="mt-1">NUIT: {receipt.nuit}</p>
              <p className="mt-3 font-semibold">Recibo interno</p>
              <p>{formatDateTime(receipt.sale.createdAt)}</p>
              <p>Operador: {receipt.operatorName}</p>
              <p>Venda: {receipt.sale.id.slice(0, 8)}</p>
            </header>
            <div className="my-4 border-t border-dashed border-ink-400" />
            <ul className="grid gap-2">
              {receipt.items.map(({ product, quantity }) => (
                <li className="flex justify-between gap-3" key={product.id}>
                  <span>{product.name} × {quantity} {productUnitShortLabels[product.unit]}</span>
                  <span className="shrink-0">{formatMoney(centsToAmount(lineAmountCents(product.price, quantity)))}</span>
                </li>
              ))}
            </ul>
            {amountToCents(receipt.sale.discount) > 0n && <p className="mt-3 flex justify-between"><span>Desconto</span><span>-{formatMoney(receipt.sale.discount)}</span></p>}
            <div className="my-3 border-t border-dashed border-ink-400" />
            <p className="flex justify-between text-base font-bold"><span>Total</span><span>{formatMoney(receipt.sale.totalAmount)}</span></p>
            <p className="mt-2 flex justify-between"><span>Pagamento</span><span>{paymentMethodLabels[receipt.sale.paymentMethod]}</span></p>
            <footer className="mt-6 text-center text-xs">Recibo interno, sem valor fiscal</footer>
          </article>
        )}
      </Modal>
    </div>
  )
}