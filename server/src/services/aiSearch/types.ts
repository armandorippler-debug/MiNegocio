import type { Currency } from '../../../../shared/types.ts'

export type AiProviderKind = 'nvidia' | 'gemini' | 'openai' | 'grok'

export interface AiSearchCategoryOption {
  id: string
  parentId: string | null
  namePt: string
  nameEs: string
}

export interface AiSearchInput {
  companyId: string
  userId: string
  query: string
  brand: string
  limit: number
  maxPhotos: number
  categoryId?: string
  subcategoryId?: string | null
  country: string
  currency: Currency
  preferredSites: string[]
  searxngUrl?: string
  categories: AiSearchCategoryOption[]
}

export interface SearchCandidate {
  title: string
  url: string
  snippet: string
  engine: string
  score: number
  languageHint?: 'pt' | 'es' | 'other'
}

export interface ExtractedPageData {
  url: string
  finalUrl: string
  domain: string
  title: string
  description: string
  textExcerpt?: string
  brand: string
  model: string
  sku: string
  gtin: string
  price: number | null
  currency: string | null
  stock: number | null
  availabilityText: string
  jsonLdRaw: Record<string, unknown>[]
  imageCandidates: Array<{ url: string; source: 'direct' | 'json_ld' | 'open_graph' | 'html_gallery' | 'upload' }>
  blocked: boolean
  reason?: string
}

export interface ValidatedImageItem {
  url: string
  originalUrl: string
  source: 'direct' | 'json_ld' | 'open_graph' | 'html_gallery' | 'upload'
  mime: string
  stored: boolean
}

export interface AiStructuredProductCandidate {
  namePt: string
  nameEs: string
  brand: string
  model: string
  commercialSku: string | null
  priceMinor: number | null
  currency: Currency | string | null
  stock: number | null
  descriptionPt: string
  descriptionEs: string
  categoryId: string
  subcategoryId: string | null
  productUrl: string
  imageUrls: string[]
  sourceName: string
}

export interface AiDiscoveredProduct {
  id: string
  namePt: string
  nameEs: string
  brand: string
  model: string
  commercialSku: string
  internalSku: string
  price: number | null
  currency: Currency
  originalPrice: number | null
  originalCurrency: string | null
  currencyMismatch: boolean
  stock: number | null
  descriptionPt: string
  descriptionEs: string
  categoryId: string
  subcategoryId: string | null
  productUrl: string
  images: string[]
  imageSources: Array<{ url: string; originalUrl?: string; source?: string }>
  sourceName: string
  fetchedAt: string
  duplicateMatches: Array<{
    productId: string
    name: string
    reason: 'sku' | 'brand_model' | 'name'
  }>
  warnings: string[]
}

export type AiSearchStage =
  | 'queued'
  | 'searching'
  | 'extracting'
  | 'analyzing'
  | 'validating_images'
  | 'normalizing'
  | 'completed'
  | 'cancelled'
  | 'error'

export interface AiSearchJobState {
  jobId: string
  companyId: string
  stage: AiSearchStage
  progress: number
  message: string
  cached: boolean
  results: AiDiscoveredProduct[]
  warnings: string[]
  error: string | null
  errorCode: string | null
  startedAt: string
  updatedAt: string
}

export interface ProviderTestResult {
  ok: boolean
  configured: boolean
  provider: string
  model?: string
  latencyMs?: number
  errorCode?: string
  message: string
}

export interface AiProvider {
  readonly kind: AiProviderKind
  readonly model: string
  isConfigured(): boolean
  testConnection(signal?: AbortSignal): Promise<ProviderTestResult>
  extractAndNormalizeProducts(
    params: {
      companyId: string
      input: AiSearchInput
      pages: ExtractedPageData[]
      enableThinking?: boolean
    },
    signal?: AbortSignal,
  ): Promise<AiStructuredProductCandidate[]>
}
