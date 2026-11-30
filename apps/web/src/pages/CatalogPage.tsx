import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, SlidersHorizontal } from 'lucide-react'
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
import {
  formatDateTime,
  formatMoney,
  formatQty,
  productPurposeLabels,
  productUnitLabels,
  productUnitShortLabels,
  roleLabels,
  type ProductPurpose,
  type ProductUnit,
  type Role,
} from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface Category {
  id: string
  name: string
  _count?: { products: number }
}

interface Product {
  id: string
  categoryId: string
  name: string
  barcode: string | null
  price: string
  costPrice: string | null
  stockQty: string
  minStock: string | null
  isService: boolean
  purpose: ProductPurpose
  unit: ProductUnit
  category: { id: string; name: string }
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface StockMovement {
  id: string
  type: 'ENTRY' | 'EXIT' | 'ADJUSTMENT'
  quantity: string
  reason: string
  createdAt: string
  product: { id: string; name: string; unit: ProductUnit }
  user: { id: string; name: string; email: string }
}

interface Operator {
  id: string
  name: string
  email: string
  role: Role
}

interface ProductForm {
  categoryId: string
  name: string
  barcode: string
  price: string
  costPrice: string
  stockQty: string
  minStock: string
  isService: boolean
  purpose: ProductPurpose
  unit: ProductUnit
}

interface StockForm {
  type: 'ENTRY' | 'EXIT' | 'ADJUSTMENT'
  quantity: string
  reason: string
}

interface CategoryForm {
  id: string | null
  name: string
}

const emptyProduct: ProductForm = {
  categoryId: '',
  name: '',
  barcode: '',
  price: '',
  costPrice: '',
  stockQty: '0',
  minStock: '5',
  isService: false,
  purpose: 'RESALE',
  unit: 'UNIT',
}

const emptyStock: StockForm = { type: 'ENTRY', quantity: '', reason: '' }

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

function decimalAtMost(value: string, threshold: string): boolean {
  const parse = (input: string) => {
    const match = /^(\d+)(?:\.(\d+))?$/.exec(input)
    if (!match) return null
    const fraction = (match[2] ?? '').replace(/0+$/, '')
    return { whole: BigInt(match[1]), fraction }
  }
  const left = parse(value)
  const right = parse(threshold)
  if (!left || !right) return false
  if (left.whole !== right.whole) return left.whole < right.whole
  const digits = Math.max(left.fraction.length, right.fraction.length)
  return BigInt(left.fraction.padEnd(digits, '0') || '0') <= BigInt(right.fraction.padEnd(digits, '0') || '0')
}

export function CatalogPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const businessType = useSessionStore((state) => state.tenant?.businessType)
  const role = useSessionStore((state) => state.user?.role)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [stockMovementPage, setStockMovementPage] = useState(1)
  const [stockOperatorId, setStockOperatorId] = useState('')
  const [productModal, setProductModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct)
  const [stockProduct, setStockProduct] = useState<Product | null>(null)
  const [stockForm, setStockForm] = useState<StockForm>(emptyStock)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [categoryForm, setCategoryForm] = useState<CategoryForm>({ id: null, name: '' })
  const [error, setError] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [search])

  const categoriesQuery = useQuery({
    queryKey: ['catalog', tenantId, 'categories'],
    queryFn: () => api<Category[]>('/api/catalog/categories'),
  })
  const productsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'products', debouncedSearch, page],
    queryFn: () => api<PageResult<Product>>(`/api/catalog/products?page=${page}&limit=20${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ''}`),
  })
  const stockOperatorsQuery = useQuery({
    queryKey: ['users', tenantId, 'stock-filter'],
    queryFn: () => api<Operator[]>('/api/users/operators'),
    enabled: role === 'ADMIN',
  })
  const stockMovementParams = new URLSearchParams({
    page: String(stockMovementPage),
    limit: '20',
  })
  if (stockOperatorId) stockMovementParams.set('userId', stockOperatorId)
  const stockMovementsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'stock-movements', stockMovementPage, stockOperatorId],
    queryFn: () => api<PageResult<StockMovement>>(`/api/catalog/stock-movements?${stockMovementParams.toString()}`),
    enabled: role === 'ADMIN',
  })

  const refreshCatalog = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'products'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'categories'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog', tenantId, 'stock-movements'] }),
    ])
  }

  const saveProductMutation = useMutation({
    mutationFn: () => editingProduct
      ? api<Product>(`/api/catalog/products/${editingProduct.id}`, {
          method: 'PATCH',
          body: {
            categoryId: productForm.categoryId,
            name: productForm.name.trim(),
            barcode: productForm.barcode.trim() || null,
            price: productForm.purpose === 'RAW_MATERIAL' ? '0' : productForm.price,
            costPrice: productForm.costPrice || null,
            minStock: productForm.minStock || null,
            isService: productForm.isService,
            purpose: productForm.purpose,
            unit: productForm.unit,
          },
        })
      : api<Product>('/api/catalog/products', {
          method: 'POST',
          body: {
            ...productForm,
            name: productForm.name.trim(),
            barcode: productForm.barcode.trim() || undefined,
            price: productForm.purpose === 'RAW_MATERIAL' ? '0' : productForm.price,
            costPrice: productForm.costPrice || undefined,
            stockQty: productForm.stockQty,
            minStock: productForm.minStock || undefined,
            purpose: productForm.purpose,
            unit: productForm.unit,
          },
        }),
    onSuccess: async () => {
      setProductModal(false)
      setError('')
      await refreshCatalog()
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const stockMutation = useMutation({
    mutationFn: () => api(`/api/catalog/products/${stockProduct?.id}/stock`, {
      method: 'POST',
      body: stockForm,
    }),
    onSuccess: async () => {
      setStockProduct(null)
      setStockForm(emptyStock)
      setError('')
      await refreshCatalog()
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  const saveCategoryMutation = useMutation({
    mutationFn: () => categoryForm.id
      ? api<Category>(`/api/catalog/categories/${categoryForm.id}`, {
          method: 'PATCH',
          body: { name: categoryForm.name.trim() },
        })
      : api<Category>('/api/catalog/categories', {
          method: 'POST',
          body: { name: categoryForm.name.trim() },
        }),
    onSuccess: async () => {
      setCategoryForm({ id: null, name: '' })
      setError('')
      await refreshCatalog()
    },
    onError: (requestError) => setError(errorMessage(requestError)),
  })

  function openNewProduct() {
    setEditingProduct(null)
    setProductForm({ ...emptyProduct, categoryId: categoriesQuery.data?.[0]?.id ?? '' })
    setError('')
    setProductModal(true)
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product)
    setProductForm({
      categoryId: product.categoryId,
      name: product.name,
      barcode: product.barcode ?? '',
      price: product.price,
      costPrice: product.costPrice ?? '',
      stockQty: product.stockQty,
      minStock: product.minStock ?? '',
      isService: product.isService,
      purpose: product.purpose,
      unit: product.unit,
    })
    setError('')
    setProductModal(true)
  }

  function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    saveProductMutation.mutate()
  }

  function submitStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    stockMutation.mutate()
  }

  function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    saveCategoryMutation.mutate()
  }

  const products = productsQuery.data?.data ?? []
  const meta = productsQuery.data?.meta
  const categories = categoriesQuery.data ?? []
  const saving = saveProductMutation.isPending

  return (
    <div className="grid gap-5">
      <PageHeader
        actions={(
          <>
            <Button onClick={() => { setCategoriesOpen(true); setError('') }} variant="secondary">
              <SlidersHorizontal aria-hidden="true" size={16} /> Categorias
            </Button>
            <Button disabled={!categories.length} onClick={openNewProduct}>
              <Plus aria-hidden="true" size={16} /> Novo produto
            </Button>
          </>
        )}
        description="Produtos, serviços e níveis de stock da empresa."
        title="Catálogo"
      />
      {error && <div aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">{error}</div>}
      {categoriesQuery.error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          <span>{errorMessage(categoriesQuery.error)}</span>
          <Button onClick={() => void categoriesQuery.refetch()} variant="secondary">Tentar novamente</Button>
        </div>
      )}
      <Card className="grid gap-4 p-0 shadow-none">
        <div className="p-4 sm:p-5">
          <Input
            aria-label="Pesquisar produtos"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar por nome ou código de barras"
            value={search}
          />
        </div>
        {productsQuery.isPending ? (
          <div className="px-5 pb-5"><Skeleton lines={5} /></div>
        ) : productsQuery.error ? (
          <div className="grid justify-items-center gap-3 px-5 pb-5 text-center">
            <p className="text-sm text-danger">{errorMessage(productsQuery.error)}</p>
            <Button onClick={() => void productsQuery.refetch()} variant="secondary">Tentar novamente</Button>
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            action={categories.length > 0 ? <Button onClick={openNewProduct}><Plus aria-hidden="true" size={16} /> Novo produto</Button> : undefined}
            description={debouncedSearch ? 'Experimente outro nome ou código de barras.' : 'Crie uma categoria e adicione o primeiro produto.'}
            title="Nenhum produto encontrado"
          />
        ) : (
          <>
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead><TableHead>Categoria</TableHead><TableHead>Código de barras</TableHead>
                  <TableHead className="text-right">Preço</TableHead><TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Acções</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const lowStock = product.minStock !== null && decimalAtMost(product.stockQty, product.minStock)
                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="grid gap-1">
                          <span className="font-medium text-ink-900">{product.name}</span>
                          <span className="flex flex-wrap gap-1.5">
                            {lowStock && <Badge variant="warning">Stock baixo</Badge>}
                            {product.isService && <Badge variant="neutral">Serviço</Badge>}
                            {!product.isService && businessType === 'RETAIL' && <Badge variant="neutral">{productPurposeLabels[product.purpose]}</Badge>}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{product.category.name}</TableCell>
                      <TableCell>{product.barcode || '—'}</TableCell>
                      <TableCell className="text-right">{product.purpose === 'RAW_MATERIAL' ? '—' : formatMoney(product.price)}</TableCell>
                      <TableCell className="text-right">
                        {formatQty(product.stockQty)} {productUnitShortLabels[product.unit]}
                        {product.minStock !== null && <span className="block text-xs text-ink-500">Mín. {formatQty(product.minStock)} {productUnitShortLabels[product.unit]}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button aria-label={`Registar movimento de stock de ${product.name}`} onClick={() => { setStockProduct(product); setStockForm(emptyStock); setError('') }} variant="secondary">Stock</Button>
                          <Button aria-label={`Editar ${product.name}`} className="px-3" onClick={() => openEditProduct(product)} variant="secondary"><Pencil aria-hidden="true" size={16} /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {meta && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3">
                <span className="text-sm text-ink-500">{meta.total} produtos · Página {meta.page} de {Math.max(1, meta.totalPages)}</span>
                <div className="flex gap-2">
                  <Button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} variant="secondary">Anterior</Button>
                  <Button disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} variant="secondary">Seguinte</Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {role === 'ADMIN' && (
        <Card className="p-0 shadow-none">
          <div className="flex flex-wrap items-end justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="font-semibold text-ink-900">Histórico de movimentos de stock</h2>
              <p className="mt-1 text-sm text-ink-500">Consulte o funcionário responsável por cada entrada, saída ou ajuste.</p>
            </div>
            <div className="w-full sm:max-w-xs">
              <Select label="Funcionário" name="stockOperatorId" onChange={(event) => { setStockOperatorId(event.target.value); setStockMovementPage(1) }} value={stockOperatorId}>
                <option value="">Todos</option>
                {(stockOperatorsQuery.data ?? []).map((operator) => <option key={operator.id} value={operator.id}>{operator.name} · {roleLabels[operator.role]}</option>)}
              </Select>
            </div>
          </div>
          {stockOperatorsQuery.error && (
            <div className="flex items-center justify-between gap-3 border-t border-ink-100 px-5 py-3 text-sm text-danger">
              <span>Não foi possível carregar os funcionários para o filtro.</span>
              <Button onClick={() => void stockOperatorsQuery.refetch()} variant="secondary">Tentar novamente</Button>
            </div>
          )}
          {stockMovementsQuery.isPending ? (
            <div className="p-5"><Skeleton lines={4} /></div>
          ) : stockMovementsQuery.error ? (
            <div className="grid justify-items-center gap-3 p-6 text-center">
              <p aria-live="polite" className="text-sm text-danger">{errorMessage(stockMovementsQuery.error)}</p>
              <Button onClick={() => void stockMovementsQuery.refetch()} variant="secondary">Tentar novamente</Button>
            </div>
          ) : stockMovementsQuery.data.data.length > 0 ? (
            <>
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow><TableHead>Data</TableHead><TableHead>Produto</TableHead><TableHead>Operador</TableHead><TableHead>Tipo</TableHead><TableHead>Motivo</TableHead><TableHead className="text-right">Quantidade</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {stockMovementsQuery.data.data.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell>{formatDateTime(movement.createdAt)}</TableCell>
                      <TableCell className="font-medium text-ink-900">{movement.product.name}</TableCell>
                      <TableCell><span className="block font-medium text-ink-900">{movement.user.name}</span><span className="text-xs text-ink-500">{movement.user.email}</span></TableCell>
                      <TableCell>{movement.type === 'ENTRY' ? 'Entrada' : movement.type === 'EXIT' ? 'Saída' : 'Ajuste'}</TableCell>
                      <TableCell>{movement.reason}</TableCell>
                      <TableCell className="text-right">{formatQty(movement.quantity)} {productUnitShortLabels[movement.product.unit]}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 px-4 py-3">
                <span className="text-sm text-ink-500">{stockMovementsQuery.data.meta.total} movimentos · Página {stockMovementsQuery.data.meta.page} de {Math.max(1, stockMovementsQuery.data.meta.totalPages)}</span>
                <div className="flex gap-2">
                  <Button disabled={stockMovementPage <= 1} onClick={() => setStockMovementPage((current) => current - 1)} variant="secondary">Anterior</Button>
                  <Button disabled={stockMovementPage >= stockMovementsQuery.data.meta.totalPages} onClick={() => setStockMovementPage((current) => current + 1)} variant="secondary">Seguinte</Button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState description="As entradas, saídas e ajustes de stock serão apresentados aqui." title="Sem movimentos de stock" />
          )}
        </Card>
      )}

      <Modal
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => setProductModal(false)} variant="secondary">Cancelar</Button>
            <Button disabled={saving || !categories.length} form="product-form" type="submit">{saving ? 'A guardar…' : 'Guardar produto'}</Button>
          </div>
        )}
        onClose={() => setProductModal(false)}
        open={productModal}
        title={editingProduct ? 'Editar produto' : 'Novo produto'}
      >
        <form className="grid gap-4" id="product-form" onSubmit={submitProduct}>
          <Select label="Categoria" name="categoryId" onChange={(event) => setProductForm((form) => ({ ...form, categoryId: event.target.value }))} required value={productForm.categoryId}>
            <option value="">Seleccione uma categoria</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
          <Input label="Nome" name="name" onChange={(event) => setProductForm((form) => ({ ...form, name: event.target.value }))} required value={productForm.name} />
          <Input label="Código de barras" name="barcode" onChange={(event) => setProductForm((form) => ({ ...form, barcode: event.target.value }))} value={productForm.barcode} />
          <label className="flex min-h-10 items-center gap-2 text-sm text-ink-700">
            <input checked={productForm.isService} onChange={(event) => setProductForm((form) => ({
              ...form,
              isService: event.target.checked,
              ...(event.target.checked ? { purpose: 'RESALE' as const, unit: 'UNIT' as const } : {}),
            }))} type="checkbox" />
            Este produto é um serviço
          </label>
          {businessType === 'RETAIL' && !productForm.isService && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Finalidade do produto" name="purpose" onChange={(event) => setProductForm((form) => ({ ...form, purpose: event.target.value as ProductPurpose }))} value={productForm.purpose}>
                <option value="RESALE">Produto de revenda</option>
                <option value="FINISHED">Produto final (produzido na empresa)</option>
                <option value="RAW_MATERIAL">Insumo / matéria-prima</option>
              </Select>
              <Select disabled={Boolean(editingProduct && !decimalAtMost(editingProduct.stockQty, '0'))} label="Unidade de medida" name="unit" onChange={(event) => setProductForm((form) => ({ ...form, unit: event.target.value as ProductUnit }))} value={productForm.unit}>
                {Object.entries(productUnitLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              <p className="text-xs leading-5 text-ink-500 sm:col-span-2">
                Produtos de revenda não precisam de ficha técnica. Registe matérias-primas apenas se produzir ou transformar produtos finais.
              </p>
              {editingProduct && <p className="text-xs text-ink-500 sm:col-span-2">A unidade não pode ser alterada depois de existirem vendas, movimentos de stock ou fichas técnicas.</p>}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {productForm.purpose !== 'RAW_MATERIAL' && (
              <Input label="Preço de venda (MT)" min="0.01" name="price" onChange={(event) => setProductForm((form) => ({ ...form, price: event.target.value }))} required step="0.01" type="number" value={productForm.price} />
            )}
            <Input label={productForm.purpose === 'RAW_MATERIAL' ? 'Custo unitário (MT)' : 'Custo de aquisição (MT)'} min="0" name="costPrice" onChange={(event) => setProductForm((form) => ({ ...form, costPrice: event.target.value }))} step="0.01" type="number" value={productForm.costPrice} />
            {!editingProduct && <Input label={`Stock inicial (${productUnitLabels[productForm.unit]})`} min="0" name="stockQty" onChange={(event) => setProductForm((form) => ({ ...form, stockQty: event.target.value }))} required step="0.001" type="number" value={productForm.stockQty} />}
            <Input label={`Stock mínimo (${productUnitLabels[productForm.unit]})`} min="0" name="minStock" onChange={(event) => setProductForm((form) => ({ ...form, minStock: event.target.value }))} step="0.001" type="number" value={productForm.minStock} />
          </div>
          {!categories.length && <p className="text-sm text-warning">Crie uma categoria antes de registar um produto.</p>}
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>

      <Modal
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => setStockProduct(null)} variant="secondary">Cancelar</Button>
            <Button disabled={stockMutation.isPending} form="stock-form" type="submit">{stockMutation.isPending ? 'A guardar…' : 'Registar movimento'}</Button>
          </div>
        )}
        onClose={() => setStockProduct(null)}
        open={stockProduct !== null}
        title={`Movimento de stock${stockProduct ? ` · ${stockProduct.name}` : ''}`}
      >
        <form className="grid gap-4" id="stock-form" onSubmit={submitStock}>
          {stockProduct && <p className="text-sm text-ink-500">Stock actual: {formatQty(stockProduct.stockQty)} {productUnitShortLabels[stockProduct.unit]}</p>}
          <Select label="Tipo de movimento" name="stockType" onChange={(event) => setStockForm((form) => ({ ...form, type: event.target.value as StockForm['type'] }))} value={stockForm.type}>
            <option value="ENTRY">Entrada</option><option value="EXIT">Saída</option><option value="ADJUSTMENT">Ajuste de stock</option>
          </Select>
          <Input
            hint={stockForm.type === 'ADJUSTMENT' ? 'Indique a diferença: positiva para aumentar ou negativa para reduzir.' : `Indique a quantidade em ${productUnitLabels[stockProduct?.unit ?? 'UNIT'].toLowerCase()}.`}
            label={`Quantidade (${productUnitLabels[stockProduct?.unit ?? 'UNIT']})`}
            name="quantity"
            onChange={(event) => setStockForm((form) => ({ ...form, quantity: event.target.value }))}
            required
            step="0.001"
            type="number"
            value={stockForm.quantity}
          />
          <Input label="Motivo" name="reason" onChange={(event) => setStockForm((form) => ({ ...form, reason: event.target.value }))} required value={stockForm.reason} />
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
        </form>
      </Modal>

      <Modal onClose={() => setCategoriesOpen(false)} open={categoriesOpen} title="Gestão de categorias">
        <div className="grid gap-5">
          <form className="grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={submitCategory}>
            <Input label={categoryForm.id ? 'Editar categoria' : 'Nova categoria'} name="categoryName" onChange={(event) => setCategoryForm((form) => ({ ...form, name: event.target.value }))} required value={categoryForm.name} />
            <Button className="self-end" disabled={saveCategoryMutation.isPending} type="submit">{categoryForm.id ? 'Guardar' : 'Criar'}</Button>
          </form>
          {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
          {categoriesQuery.isPending ? <Skeleton lines={3} /> : categoriesQuery.error ? (
            <div className="grid gap-2 text-sm text-danger">
              <p>{errorMessage(categoriesQuery.error)}</p>
              <Button onClick={() => void categoriesQuery.refetch()} variant="secondary">Tentar novamente</Button>
            </div>
          ) : categories.length ? (
            <ul className="divide-y divide-ink-100 border-y border-ink-100">
              {categories.map((category) => (
                <li className="flex items-center justify-between gap-3 py-3" key={category.id}>
                  <span className="text-sm text-ink-800">{category.name}<span className="ml-2 text-xs text-ink-500">{category._count?.products ?? 0} produtos</span></span>
                  <Button onClick={() => { setCategoryForm({ id: category.id, name: category.name }); setError('') }} variant="secondary">Editar</Button>
                </li>
              ))}
            </ul>
          ) : <EmptyState description="Adicione uma categoria para organizar os produtos." title="Sem categorias" />}
        </div>
      </Modal>
    </div>
  )
}
