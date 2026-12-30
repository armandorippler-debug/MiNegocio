import { randomUUID } from 'node:crypto'
import type { Product } from '../../../../shared/types.ts'
import type {
  AiDiscoveredProduct,
  AiSearchInput,
  AiStructuredProductCandidate,
  ValidatedImageItem,
} from './types.ts'

function normalizeIdentityText(value: string): string {
  return value.normalize('NFKC').trim().toUpperCase().replace(/\s+/g, ' ')
}

export function generateInternalSku(brand: string, model: string, name: string): string {
  const identity = JSON.stringify([
    normalizeIdentityText(brand),
    normalizeIdentityText(model),
    normalizeIdentityText(name),
  ])
  let a = 2166136261
  let b = 5381
  for (let i = 0; i < identity.length; i++) {
    a = Math.imul(a ^ identity.charCodeAt(i), 16777619)
    b = Math.imul(b, 33) ^ identity.charCodeAt(i)
  }
  return (
    'MN-INT-' +
    (a >>> 0).toString(16).padStart(8, '0').toUpperCase() +
    (b >>> 0).toString(16).padStart(8, '0').toUpperCase()
  )
}

function findDuplicates(
  candidate: { commercialSku: string; brand: string; model: string; namePt: string; nameEs: string },
  existingProducts: Product[],
): AiDiscoveredProduct['duplicateMatches'] {
  const matches: AiDiscoveredProduct['duplicateMatches'] = []
  const normSku = normalizeIdentityText(candidate.commercialSku)
  const normBrand = normalizeIdentityText(candidate.brand)
  const normModel = normalizeIdentityText(candidate.model)
  const normNamePt = normalizeIdentityText(candidate.namePt)
  const normNameEs = normalizeIdentityText(candidate.nameEs)

  for (const existing of existingProducts) {
    if (normSku && normalizeIdentityText(existing.sku) === normSku) {
      matches.push({ productId: existing.id, name: existing.name, reason: 'sku' })
      continue
    }
    if (
      normBrand &&
      normModel &&
      normalizeIdentityText(existing.brand) === normBrand &&
      normalizeIdentityText(existing.model) === normModel
    ) {
      matches.push({ productId: existing.id, name: existing.name, reason: 'brand_model' })
      continue
    }
    const existingName = normalizeIdentityText(existing.name)
    if (existingName && (existingName === normNamePt || existingName === normNameEs)) {
      matches.push({ productId: existing.id, name: existing.name, reason: 'name' })
    }
  }

  return matches
}

export function normalizeDiscoveredProduct(
  candidate: AiStructuredProductCandidate,
  validatedImages: ValidatedImageItem[],
  input: AiSearchInput,
  existingProducts: Product[],
): AiDiscoveredProduct {
  const commercialSku = (candidate.commercialSku || '').trim()
  const internalSku = commercialSku
    ? ''
    : generateInternalSku(candidate.brand, candidate.model, candidate.namePt || candidate.nameEs)

  const originalCurrency = candidate.currency ? candidate.currency.toUpperCase() : null
  const currencyMismatch = Boolean(
    originalCurrency && originalCurrency !== input.currency && candidate.priceMinor !== null,
  )

  const warnings: string[] = []
  if (candidate.priceMinor === null) {
    warnings.push('price_not_found')
  }
  if (candidate.stock === null) {
    warnings.push('stock_not_found')
  }
  if (currencyMismatch) {
    warnings.push(`currency_mismatch:${originalCurrency}`)
  }
  if (validatedImages.length === 0) {
    warnings.push('images_not_found')
  }

  const validCategory = input.categories.find((c) => c.id === candidate.categoryId && !c.parentId)
  const categoryId = validCategory?.id || input.categoryId || ''
  const validSub = input.categories.find(
    (c) => c.id === candidate.subcategoryId && c.parentId === categoryId,
  )
  const subcategoryId = validSub?.id || (categoryId === input.categoryId ? input.subcategoryId || null : null)

  const duplicateMatches = findDuplicates(
    {
      commercialSku,
      brand: candidate.brand,
      model: candidate.model,
      namePt: candidate.namePt,
      nameEs: candidate.nameEs,
    },
    existingProducts,
  )
  if (duplicateMatches.length > 0) {
    warnings.push('possible_duplicate')
  }

  return {
    id: randomUUID(),
    namePt: candidate.namePt,
    nameEs: candidate.nameEs,
    brand: candidate.brand,
    model: candidate.model,
    commercialSku,
    internalSku,
    price: currencyMismatch ? null : candidate.priceMinor,
    currency: input.currency,
    originalPrice: candidate.priceMinor,
    originalCurrency,
    currencyMismatch,
    stock: candidate.stock,
    descriptionPt: candidate.descriptionPt,
    descriptionEs: candidate.descriptionEs,
    categoryId,
    subcategoryId,
    productUrl: candidate.productUrl,
    images: validatedImages.map((v) => v.url),
    imageSources: validatedImages.map((v) => ({
      url: v.url,
      originalUrl: v.originalUrl,
      source: v.source,
    })),
    sourceName: candidate.sourceName || (() => {
      try {
        return new URL(candidate.productUrl).hostname
      } catch {
        return 'web'
      }
    })(),
    fetchedAt: new Date().toISOString(),
    duplicateMatches,
    warnings,
  }
}
