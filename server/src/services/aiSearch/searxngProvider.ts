import type { ProviderTestResult, SearchCandidate } from './types.ts'

const DEFAULT_SEARXNG_URL = 'http://127.0.0.1:8888'
const SEARXNG_TIMEOUT_MS = 10000

function normalizeSearxngBase(override?: string): string {
  const raw = (override || process.env.SEARXNG_URL || DEFAULT_SEARXNG_URL).trim()
  return raw.replace(/\/+$/, '')
}

function buildSearchQueries(params: {
  query: string
  brand: string
  country: string
  preferredSites: string[]
}): string[] {
  const baseTerm = [params.brand.trim(), params.query.trim()].filter(Boolean).join(' ').trim()
  const queries: string[] = []

  if (params.preferredSites.length > 0) {
    const siteFilter = params.preferredSites
      .slice(0, 4)
      .map((s) => `site:${s.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')}`)
      .join(' OR ')
    queries.push(`${baseTerm} (${siteFilter})`)
  }

  const countryHint =
    params.country.toUpperCase() === 'PY'
      ? 'Paraguay precio OR Gs'
      : params.country.toUpperCase() === 'BR'
        ? 'Brasil preço'
        : 'price'

  queries.push(`${baseTerm} ${countryHint}`)
  queries.push(`${baseTerm} ficha técnica modelo`)
  return [...new Set(queries)]
}

function scoreCandidate(urlStr: string, title: string, country: string, preferredSites: string[]): number {
  let score = 0
  const lowerUrl = urlStr.toLowerCase()
  const lowerTitle = title.toLowerCase()

  if (country.toUpperCase() === 'PY' && (lowerUrl.includes('.py/') || lowerUrl.endsWith('.py'))) {
    score += 30
  }
  for (const site of preferredSites) {
    const clean = site.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
    if (clean && lowerUrl.includes(clean)) score += 40
  }
  if (/dewalt|bosch|makita|stanley|tramontina|tienda|store|ferreteria|ferramientas|produto|product/i.test(lowerUrl)) {
    score += 15
  }
  if (/youtube\.com|facebook\.com|instagram\.com|pinterest\.com|tiktok\.com|wikipedia\.org/i.test(lowerUrl)) {
    score -= 40
  }
  if (/\/(product-category|categoria|categorias|promociones|ofertas|blog|news)\b/i.test(lowerUrl)) {
    score -= 25
  }
  try {
    const pathname = new URL(urlStr).pathname
    if (pathname === '/' || pathname === '') score -= 25
    if (/\/(producto|product|item|p|articulo)\b/i.test(pathname) || /[A-Z]{2,}\d{2,}/i.test(pathname)) {
      score += 25
    }
  } catch {
    // ignore
  }
  if (/precio|gs\.|guaran|comprar|especific|modelo/i.test(lowerTitle)) {
    score += 10
  }
  return score
}

export class SearxngSearchProvider {
  getBaseUrl(override?: string): string {
    return normalizeSearxngBase(override)
  }

  async testConnection(overrideUrl?: string, signal?: AbortSignal): Promise<ProviderTestResult> {
    const base = this.getBaseUrl(overrideUrl)
    const started = Date.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const onAbort = () => controller.abort()
    signal?.addEventListener('abort', onAbort, { once: true })

    try {
      const res = await fetch(`${base}/search?q=test&format=json`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      const latencyMs = Date.now() - started
      if (!res.ok) {
        return {
          ok: false,
          configured: true,
          provider: 'searxng',
          latencyMs,
          errorCode: `HTTP_${res.status}`,
          message: `SearXNG respondeu HTTP ${res.status} em ${base}.`,
        }
      }
      return {
        ok: true,
        configured: true,
        provider: 'searxng',
        latencyMs,
        message: `SearXNG conectado em ${base}.`,
      }
    } catch {
      return {
        ok: false,
        configured: true,
        provider: 'searxng',
        latencyMs: Date.now() - started,
        errorCode: 'SEARXNG_UNAVAILABLE',
        message: `SearXNG indisponível em ${base}. Verifique se o serviço local está ativo.`,
      }
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
  }

  async searchProducts(
    params: {
      query: string
      brand: string
      country: string
      limit: number
      preferredSites: string[]
      searxngUrl?: string
    },
    signal?: AbortSignal,
  ): Promise<SearchCandidate[]> {
    const base = this.getBaseUrl(params.searxngUrl)
    const queries = buildSearchQueries(params)
    const langs = ['es', 'pt']
    const seenUrls = new Set<string>()
    const collected: SearchCandidate[] = []

    for (const q of queries) {
      for (const lang of langs) {
        if (signal?.aborted) throw new Error('CANCELLED')
        const url = new URL(`${base}/search`)
        url.searchParams.set('q', q)
        url.searchParams.set('format', 'json')
        url.searchParams.set('language', lang)
        url.searchParams.set('safesearch', '1')

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), SEARXNG_TIMEOUT_MS)
        const onAbort = () => controller.abort()
        signal?.addEventListener('abort', onAbort, { once: true })

        try {
          const res = await fetch(url.href, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          })
          if (!res.ok) {
            throw new Error(`SEARXNG_HTTP_${res.status}`)
          }
          const json = (await res.json()) as {
            results?: Array<{
              url?: string
              title?: string
              content?: string
              engine?: string
            }>
          }
          for (const item of json.results ?? []) {
            if (!item.url || !/^https?:\/\//i.test(item.url)) continue
            if (seenUrls.has(item.url)) continue
            seenUrls.add(item.url)
            collected.push({
              title: (item.title || '').trim(),
              url: item.url,
              snippet: (item.content || '').trim(),
              engine: item.engine || 'searxng',
              score: scoreCandidate(item.url, item.title || '', params.country, params.preferredSites),
              languageHint: lang === 'pt' ? 'pt' : 'es',
            })
          }
        } catch (err) {
          if (signal?.aborted) throw new Error('CANCELLED')
          if (err instanceof Error && err.message.startsWith('SEARXNG_HTTP_')) throw err
          throw new Error('SEARXNG_UNAVAILABLE')
        } finally {
          clearTimeout(timer)
          signal?.removeEventListener('abort', onAbort)
        }
      }
      if (collected.length >= params.limit * 3) break
    }

    return collected
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.min(20, Math.max(params.limit * 2, 6)))
  }
}
