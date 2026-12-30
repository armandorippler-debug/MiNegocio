import { randomUUID } from 'node:crypto'
import type { Product } from '../../../../shared/types.ts'
import { validatePreviewImages } from './imageValidator.ts'
import { createAiProvider } from './nvidiaProvider.ts'
import { PlaywrightPageExtractor } from './playwrightExtractor.ts'
import { normalizeDiscoveredProduct } from './productNormalizer.ts'
import { SearxngSearchProvider } from './searxngProvider.ts'
import type {
  AiDiscoveredProduct,
  AiProvider,
  AiSearchInput,
  AiSearchJobState,
  AiSearchStage,
} from './types.ts'

const CACHE_TTL_MS = 15 * 60 * 1000
const MAX_CONCURRENT_JOBS = 2

interface CacheEntry {
  expiresAt: number
  results: AiDiscoveredProduct[]
  warnings: string[]
}

interface ActiveJob {
  state: AiSearchJobState
  controller: AbortController
}

export interface OrchestratorDeps {
  aiProvider?: AiProvider
  searchProvider?: SearxngSearchProvider
  pageExtractor?: PlaywrightPageExtractor
  validateImages?: typeof validatePreviewImages
}

export class AiSearchOrchestrator {
  private readonly jobs = new Map<string, ActiveJob>()
  private readonly cache = new Map<string, CacheEntry>()
  private activeCount = 0

  private readonly aiProvider: AiProvider
  private readonly searchProvider: SearxngSearchProvider
  private readonly pageExtractor: PlaywrightPageExtractor
  private readonly validateImages: typeof validatePreviewImages

  constructor(deps?: OrchestratorDeps) {
    this.aiProvider = deps?.aiProvider ?? createAiProvider('nvidia')
    this.searchProvider = deps?.searchProvider ?? new SearxngSearchProvider()
    this.pageExtractor = deps?.pageExtractor ?? new PlaywrightPageExtractor()
    this.validateImages = deps?.validateImages ?? validatePreviewImages
  }

  private buildCacheKey(input: AiSearchInput): string {
    return JSON.stringify([
      input.companyId,
      input.query.trim().toLowerCase(),
      input.brand.trim().toLowerCase(),
      input.limit,
      input.maxPhotos,
      input.country.toUpperCase(),
      input.currency,
      input.preferredSites.map((s) => s.toLowerCase()).sort(),
    ])
  }

  private updateJob(jobId: string, patch: Partial<AiSearchJobState>) {
    const job = this.jobs.get(jobId)
    if (!job) return
    job.state = {
      ...job.state,
      ...patch,
      updatedAt: new Date().toISOString(),
    }
  }

  getJob(jobId: string, companyId: string): AiSearchJobState | null {
    const job = this.jobs.get(jobId)
    if (!job || job.state.companyId !== companyId) return null
    return job.state
  }

  cancelJob(jobId: string, companyId: string): boolean {
    const job = this.jobs.get(jobId)
    if (!job || job.state.companyId !== companyId) return false
    job.controller.abort(new Error('CANCELLED'))
    this.updateJob(jobId, {
      stage: 'cancelled',
      message: 'Pesquisa cancelada pelo usuário.',
      errorCode: 'CANCELLED',
    })
    return true
  }

  async testConnections(searxngUrl?: string) {
    const [nvidia, searxng] = await Promise.all([
      this.aiProvider.testConnection(),
      this.searchProvider.testConnection(searxngUrl),
    ])
    return { nvidia, searxng }
  }

  startSearch(
    input: AiSearchInput,
    baseUrl: string,
    getExistingProducts: () => Product[],
  ): { jobId: string } {
    if (this.activeCount >= MAX_CONCURRENT_JOBS) {
      throw new Error('TOO_MANY_CONCURRENT_SEARCHES')
    }

    const jobId = randomUUID()
    const now = new Date().toISOString()
    const controller = new AbortController()
    const initial: AiSearchJobState = {
      jobId,
      companyId: input.companyId,
      stage: 'queued',
      progress: 5,
      message: 'Preparando pesquisa inteligente...',
      cached: false,
      results: [],
      warnings: [],
      error: null,
      errorCode: null,
      startedAt: now,
      updatedAt: now,
    }

    this.jobs.set(jobId, { state: initial, controller })
    void this.runJob(jobId, input, baseUrl, getExistingProducts, controller.signal)
    return { jobId }
  }

  private setStage(jobId: string, stage: AiSearchStage, progress: number, message: string) {
    this.updateJob(jobId, { stage, progress, message })
  }

  private async runJob(
    jobId: string,
    input: AiSearchInput,
    baseUrl: string,
    getExistingProducts: () => Product[],
    signal: AbortSignal,
  ) {
    this.activeCount += 1
    try {
      const cacheKey = this.buildCacheKey(input)
      const cached = this.cache.get(cacheKey)
      if (cached && cached.expiresAt > Date.now()) {
        this.updateJob(jobId, {
          stage: 'completed',
          progress: 100,
          message: `Resultados recuperados do cache (${cached.results.length}).`,
          cached: true,
          results: cached.results,
          warnings: cached.warnings,
        })
        return
      }

      if (!this.aiProvider.isConfigured()) {
        throw new Error('API_KEY_MISSING')
      }

      this.setStage(jobId, 'searching', 15, 'Pesquisando lojas e fabricantes via SearXNG...')
      const candidates = await this.searchProvider.searchProducts(
        {
          query: input.query,
          brand: input.brand,
          country: input.country,
          limit: input.limit,
          preferredSites: input.preferredSites,
          searxngUrl: input.searxngUrl,
        },
        signal,
      )

      if (signal.aborted) throw new Error('CANCELLED')
      if (!candidates.length) {
        this.updateJob(jobId, {
          stage: 'completed',
          progress: 100,
          message: 'Nenhum resultado encontrado para os termos informados.',
          results: [],
          warnings: ['no_search_results'],
        })
        return
      }

      this.setStage(
        jobId,
        'extracting',
        38,
        `Extraindo dados e metadados de ${candidates.length} página(s) com Playwright...`,
      )
      const pages = await this.pageExtractor.extractPages(candidates, signal)
      if (signal.aborted) throw new Error('CANCELLED')

      const accessiblePages = pages.filter((p) => !p.blocked && (p.title || p.description || p.jsonLdRaw.length))
      const blockedCount = pages.filter((p) => p.blocked).length
      const warnings: string[] = []
      if (blockedCount > 0) {
        warnings.push(`blocked_sites:${blockedCount}`)
      }
      if (!accessiblePages.length) {
        this.updateJob(jobId, {
          stage: 'completed',
          progress: 100,
          message: 'Os sites encontrados bloquearam a extração ou não retornaram dados.',
          results: [],
          warnings: [...warnings, 'all_sites_blocked'],
        })
        return
      }

      this.setStage(
        jobId,
        'analyzing',
        62,
        'Analisando e estruturando produtos com NVIDIA Nemotron...',
      )
      const structured = await this.aiProvider.extractAndNormalizeProducts(
        {
          companyId: input.companyId,
          input,
          pages: accessiblePages,
          enableThinking: true,
        },
        signal,
      )
      if (signal.aborted) throw new Error('CANCELLED')

      this.setStage(
        jobId,
        'validating_images',
        82,
        'Validando fotografias reais e eliminando duplicadas...',
      )
      const existingProducts = getExistingProducts()
      const discovered: AiDiscoveredProduct[] = []

      for (const item of structured) {
        if (signal.aborted) throw new Error('CANCELLED')
        const matchingPage = accessiblePages.find(
          (p) => p.finalUrl === item.productUrl || p.url === item.productUrl,
        )
        const sourceMap = new Map(
          (matchingPage?.imageCandidates ?? []).map((c) => [c.url, c.source]),
        )
        const imgInputs = item.imageUrls.map((u) => ({
          url: u,
          source: sourceMap.get(u) ?? ('direct' as const),
        }))
        const validatedImgs = await this.validateImages(
          imgInputs,
          {
            companyId: input.companyId,
            baseUrl,
            maxPhotos: input.maxPhotos,
          },
          signal,
        )
        discovered.push(normalizeDiscoveredProduct(item, validatedImgs, input, existingProducts))
      }

      this.setStage(jobId, 'normalizing', 95, 'Finalizando normalização e checagem de duplicidades...')
      this.cache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        results: discovered,
        warnings,
      })

      this.updateJob(jobId, {
        stage: 'completed',
        progress: 100,
        message: `${discovered.length} produto(s) encontrado(s) para revisão.`,
        results: discovered,
        warnings,
      })
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN_ERROR'
      if (signal.aborted || code === 'CANCELLED') {
        this.updateJob(jobId, {
          stage: 'cancelled',
          message: 'Pesquisa cancelada pelo usuário.',
          errorCode: 'CANCELLED',
        })
      } else {
        this.updateJob(jobId, {
          stage: 'error',
          error: mapErrorMessage(code),
          errorCode: code,
          message: mapErrorMessage(code),
        })
      }
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1)
    }
  }
}

function mapErrorMessage(code: string): string {
  switch (code) {
    case 'API_KEY_MISSING':
      return 'NVIDIA_API_KEY não configurada no servidor.'
    case 'INVALID_API_KEY':
      return 'Chave NVIDIA_API_KEY inválida ou não autorizada.'
    case 'RATE_LIMITED':
    case 'RATE_LIMIT_EXCEEDED':
      return 'Limite de requisições atingido. Aguarde antes de tentar novamente.'
    case 'SEARXNG_UNAVAILABLE':
      return 'Servidor SearXNG indisponível no endereço configurado.'
    case 'TIMEOUT':
      return 'Tempo limite excedido ao consultar o provedor de IA.'
    default:
      return `Falha na pesquisa inteligente (${code}).`
  }
}

export const defaultAiSearchOrchestrator = new AiSearchOrchestrator()
