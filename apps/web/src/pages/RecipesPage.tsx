import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Link } from 'react-router-dom'
import { ApiError, api } from '@/lib/api'
import { formatQty, productUnitLabels, productUnitShortLabels, type ProductPurpose, type ProductUnit } from '@/lib/format'
import { useSessionStore } from '@/stores/session'

interface Product {
  id: string
  name: string
  isService: boolean
  purpose: ProductPurpose
  unit: ProductUnit
}

interface PageResult<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

interface RecipeIngredient {
  id: string
  productId: string
  rawMaterialId: string
  quantity: string
  product: { name: string }
}

interface IngredientForm {
  rawMaterialId: string
  quantity: string
}

interface IngredientDraft {
  productId: string
  ingredients: IngredientForm[]
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

export function RecipesPage() {
  const queryClient = useQueryClient()
  const tenantId = useSessionStore((state) => state.tenant?.id)
  const [productId, setProductId] = useState('')
  const [ingredientDraft, setIngredientDraft] = useState<IngredientDraft | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const productsQuery = useQuery({
    queryKey: ['catalog', tenantId, 'recipe-products'],
    queryFn: async () => {
      const firstPage = await api<PageResult<Product>>('/api/catalog/products?page=1&limit=100')
      if (firstPage.meta.totalPages <= 1) return firstPage.data
      const remainingPages = await Promise.all(
        Array.from({ length: firstPage.meta.totalPages - 1 }, (_, index) =>
          api<PageResult<Product>>(`/api/catalog/products?page=${index + 2}&limit=100`),
        ),
      )
      return [...firstPage.data, ...remainingPages.flatMap((result) => result.data)]
    },
  })
  const recipeQuery = useQuery({
    queryKey: ['recipes', tenantId, productId],
    queryFn: () => api<RecipeIngredient[]>(`/api/recipes/${productId}`),
    enabled: Boolean(productId),
  })

  const products = productsQuery.data ?? []
  const finishedProducts = products.filter((product) => !product.isService && product.purpose === 'FINISHED')
  const selectedProduct = finishedProducts.find((product) => product.id === productId)
  const materials = products.filter((product) => !product.isService && product.purpose === 'RAW_MATERIAL')
  const ingredients = ingredientDraft?.productId === productId
    ? ingredientDraft.ingredients
    : (recipeQuery.data?.length
      ? recipeQuery.data.map((ingredient) => ({ rawMaterialId: ingredient.rawMaterialId, quantity: ingredient.quantity }))
      : [{ rawMaterialId: '', quantity: '1' }])
  const hasMissingIngredient = ingredients.some((ingredient) => !ingredient.rawMaterialId || !ingredient.quantity)
  const updateIngredients = (update: (current: IngredientForm[]) => IngredientForm[]) => {
    setIngredientDraft({ productId, ingredients: update(ingredients) })
  }

  const saveMutation = useMutation({
    mutationFn: () => api<{ message: string; result: { count: number } }>('/api/recipes', {
      method: 'POST',
      body: {
        productId,
        ingredients: ingredients.map((ingredient) => ({
          rawMaterialId: ingredient.rawMaterialId,
          quantity: ingredient.quantity,
        })),
      },
    }),
    onSuccess: async () => {
      setError('')
      setNotice('Ficha técnica guardada com sucesso.')
      await queryClient.invalidateQueries({ queryKey: ['recipes', tenantId, productId] })
    },
    onError: (requestError) => { setNotice(''); setError(errorMessage(requestError)) },
  })

  return (
    <div className="grid gap-5">
      <header className="grid gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">Fichas técnicas</h1>
        <p className="max-w-2xl text-sm text-ink-500">Use esta área apenas quando produzir ou transformar artigos. Os produtos de revenda podem ser vendidos sem ficha técnica.</p>
      </header>
      <Card className="grid gap-5">
        {productsQuery.isPending ? <Skeleton lines={3} /> : productsQuery.error ? (
          <div className="grid gap-3"><p className="text-sm text-danger">{errorMessage(productsQuery.error)}</p><Button onClick={() => void productsQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
        ) : finishedProducts.length === 0 ? (
          <div className="grid gap-3">
            <EmptyState description="Registe um produto como Produto final e os respectivos insumos no Catálogo. Os produtos de revenda não precisam desta configuração." title="Sem produtos finais registados" />
            <Link className="text-sm font-semibold text-brand-800 underline" to="/app/catalog">Abrir Catálogo</Link>
          </div>
        ) : (
          <Select label="Produto final" name="finishedProduct" onChange={(event) => { setProductId(event.target.value); setIngredientDraft(null); setError(''); setNotice('') }} value={productId}>
            <option value="">Seleccione um produto final</option>
            {finishedProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {productUnitLabels[product.unit]}</option>)}
          </Select>
        )}
        {productId && (
          <>
            <section className="grid gap-3 border-t border-ink-200 pt-5">
              <div>
                <h2 className="font-semibold text-ink-900">Insumos por unidade produzida</h2>
                <p className="mt-1 text-sm text-ink-500">{selectedProduct?.name} · {selectedProduct ? productUnitLabels[selectedProduct.unit] : ''}</p>
              </div>
              {recipeQuery.isPending ? <Skeleton lines={4} /> : recipeQuery.error ? (
                <div className="grid gap-3"><p className="text-sm text-danger">{errorMessage(recipeQuery.error)}</p><Button onClick={() => void recipeQuery.refetch()} variant="secondary">Tentar novamente</Button></div>
              ) : materials.length === 0 ? (
                <div className="grid gap-2">
                  <p className="text-sm text-warning">Registe primeiro pelo menos um produto como insumo ou matéria-prima no Catálogo.</p>
                  <Link className="text-sm font-semibold text-brand-800 underline" to="/app/catalog">Abrir Catálogo</Link>
                </div>
              ) : (
                <div className="grid gap-3">
                  {ingredients.map((ingredient, index) => (
                    <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)_auto]" key={`${productId}-${index}`}>
                      <Select label="Insumo / matéria-prima" name={`raw-material-${index}`} onChange={(event) => updateIngredients((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, rawMaterialId: event.target.value } : entry))} required value={ingredient.rawMaterialId}>
                        <option value="">Seleccione um insumo</option>
                        {materials.map((material) => <option key={material.id} value={material.id}>{material.name} · {productUnitLabels[material.unit]}</option>)}
                      </Select>
                      <label className="grid gap-1.5 text-sm font-medium text-ink-700">
                        Quantidade usada ({ingredient.rawMaterialId ? productUnitLabels[materials.find((material) => material.id === ingredient.rawMaterialId)?.unit ?? 'UNIT'] : 'unidade'})
                        <input
                          aria-label={`Quantidade do insumo ${index + 1}`}
                          className="min-h-10 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                          min="0.001"
                          onChange={(event) => updateIngredients((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, quantity: event.target.value } : entry))}
                          required
                          step="0.001"
                          type="number"
                          value={ingredient.quantity}
                        />
                      </label>
                      <Button aria-label={`Remover insumo ${index + 1}`} className="px-3" disabled={ingredients.length === 1} onClick={() => updateIngredients((current) => current.filter((_, entryIndex) => entryIndex !== index))} variant="secondary"><Trash2 aria-hidden="true" size={16} /></Button>
                    </div>
                  ))}
                  <Button className="justify-self-start" onClick={() => updateIngredients((current) => [...current, { rawMaterialId: '', quantity: '1' }])} variant="secondary"><Plus aria-hidden="true" size={16} /> Adicionar insumo</Button>
                </div>
              )}
              {recipeQuery.data?.length ? (
                <div className="rounded-lg bg-ink-50 p-3 text-sm text-ink-600">
                  Ficha actual: {recipeQuery.data.map((ingredient) => {
                    const material = materials.find((product) => product.id === ingredient.rawMaterialId)
                    const materialName = material?.name ?? 'Insumo'
                    return `${materialName} (${formatQty(ingredient.quantity)} ${material ? productUnitShortLabels[material.unit] : ''})`
                  }).join(', ')}
                </div>
              ) : null}
              {error && <p aria-live="polite" className="text-sm text-danger">{error}</p>}
              {notice && <p aria-live="polite" className="text-sm text-success">{notice}</p>}
              <Button disabled={saveMutation.isPending || recipeQuery.isPending || materials.length === 0 || hasMissingIngredient} onClick={() => { setError(''); setNotice(''); saveMutation.mutate() }}>
                {saveMutation.isPending ? 'A guardar…' : recipeQuery.data?.length ? 'Guardar alterações' : 'Criar ficha técnica'}
              </Button>
            </section>
          </>
        )}
        <p className="border-t border-ink-200 pt-4 text-xs text-ink-500">A ficha técnica substitui a composição anterior ao ser guardada. Produtos de revenda continuam disponíveis para venda sem qualquer ficha técnica.</p>
      </Card>
    </div>
  )
}
