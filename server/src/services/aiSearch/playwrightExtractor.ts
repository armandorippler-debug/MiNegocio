import { chromium, type Browser } from 'playwright'
import { assertSafePublicUrl, extractCandidateUrlsFromHtml } from '../mediaExtractor.ts'
import type { ExtractedPageData, SearchCandidate } from './types.ts'

const PAGE_TIMEOUT_MS = 12000
const MAX_CONCURRENT_PAGES = 2
const MAX_HTML_CHARS = 300_000

const BLOCKED_BODY_RE =
  /(cf-browser-verification|attention required! \| cloudflare|verify you are human|captcha|access denied|robot check)/i

function parsePriceToMinor(rawPrice: unknown, currency: string | null): number | null {
  if (typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0) {
    const cur = (currency || '').toUpperCase()
    if (cur === 'PYG') return Math.round(rawPrice)
    return Math.round(rawPrice * 100)
  }
  if (typeof rawPrice !== 'string') return null
  const cleaned = rawPrice.replace(/[^\d.,]/g, '').trim()
  if (!cleaned) return null
  const cur = (currency || '').toUpperCase()
  if (cur === 'PYG') {
    const digits = cleaned.replace(/[.,]/g, '')
    const val = Number(digits)
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null
  }
  let normalized = cleaned
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '')
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',')
    normalized = parts[parts.length - 1].length <= 2 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '')
  }
  const num = Number(normalized)
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) : null
}

function findProductJsonLd(node: unknown, out: Record<string, unknown>[]) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) findProductJsonLd(item, out)
    return
  }
  const rec = node as Record<string, unknown>
  const typeVal = rec['@type']
  const isProduct =
    (typeof typeVal === 'string' && /product/i.test(typeVal)) ||
    (Array.isArray(typeVal) && typeVal.some((t) => typeof t === 'string' && /product/i.test(t)))
  if (isProduct) out.push(rec)
  if (rec['@graph']) findProductJsonLd(rec['@graph'], out)
}

function extractBrandName(brandVal: unknown): string {
  if (typeof brandVal === 'string') return brandVal.trim()
  if (brandVal && typeof brandVal === 'object') {
    const name = (brandVal as { name?: unknown }).name
    if (typeof name === 'string') return name.trim()
  }
  return ''
}

export class PlaywrightPageExtractor {
  private async extractSinglePage(
    browser: Browser,
    candidate: SearchCandidate,
    signal?: AbortSignal,
  ): Promise<ExtractedPageData> {
    const domain = (() => {
      try {
        return new URL(candidate.url).hostname
      } catch {
        return ''
      }
    })()

    const empty = (blocked: boolean, reason: string): ExtractedPageData => ({
      url: candidate.url,
      finalUrl: candidate.url,
      domain,
      title: candidate.title,
      description: candidate.snippet,
      brand: '',
      model: '',
      sku: '',
      gtin: '',
      price: null,
      currency: null,
      stock: null,
      availabilityText: '',
      jsonLdRaw: [],
      imageCandidates: [],
      blocked,
      reason,
    })

    if (signal?.aborted) throw new Error('CANCELLED')

    try {
      await assertSafePublicUrl(candidate.url)
    } catch (err) {
      return empty(true, err instanceof Error ? err.message : 'UNSAFE_URL')
    }

    const context = await browser.newContext({
      userAgent: 'MiNegocioCatalogBot/1.0 (+https://minegocio.local)',
      locale: 'es-PY',
      ignoreHTTPSErrors: false,
    })

    try {
      const page = await context.newPage()
      await page.route('**/*', async (route) => {
        const req = route.request()
        const rType = req.resourceType()
        if (rType === 'media' || rType === 'font' || rType === 'stylesheet') {
          await route.abort()
          return
        }
        try {
          await assertSafePublicUrl(req.url())
          await route.continue()
        } catch {
          await route.abort('blockedbyclient')
        }
      })

      const onAbort = () => {
        void page.close().catch(() => undefined)
      }
      signal?.addEventListener('abort', onAbort, { once: true })

      try {
        const response = await page.goto(candidate.url, {
          waitUntil: 'domcontentloaded',
          timeout: PAGE_TIMEOUT_MS,
        })

        if (!response) return empty(false, 'NO_RESPONSE')
        const status = response.status()
        if (status === 401 || status === 403 || status === 429) {
          return empty(true, `HTTP_${status}`)
        }
        if (status >= 400) {
          return empty(false, `HTTP_${status}`)
        }

        const finalUrl = page.url()
        await assertSafePublicUrl(finalUrl)

        const rawHtml = (await page.content()).slice(0, MAX_HTML_CHARS)
        if (BLOCKED_BODY_RE.test(rawHtml)) {
          return empty(true, 'ANTI_BOT_CHALLENGE')
        }

        const domData = await page.evaluate(() => {
          const getMeta = (sel: string) =>
            document.querySelector(sel)?.getAttribute('content')?.trim() || ''
          const jsonLdScripts = Array.from(
            document.querySelectorAll('script[type="application/ld+json"]'),
          ).map((el) => el.textContent || '')
          return {
            title: (document.querySelector('h1')?.textContent || document.title || '').trim(),
            description:
              getMeta('meta[property="og:description"]') ||
              getMeta('meta[name="description"]') ||
              '',
            ogPrice:
              getMeta('meta[property="product:price:amount"]') ||
              getMeta('meta[property="og:price:amount"]'),
            ogCurrency:
              getMeta('meta[property="product:price:currency"]') ||
              getMeta('meta[property="og:price:currency"]'),
            textExcerpt: (
              document.querySelector('main')?.textContent ||
              document.body?.textContent ||
              ''
            )
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 1500),
            jsonLdScripts,
          }
        })

        const jsonLdProducts: Record<string, unknown>[] = []
        for (const raw of domData.jsonLdScripts) {
          try {
            findProductJsonLd(JSON.parse(raw), jsonLdProducts)
          } catch {
            // ignore invalid JSON-LD
          }
        }

        const firstLd = jsonLdProducts[0]
        const offers = firstLd?.offers
        const firstOffer = (
          Array.isArray(offers) ? offers[0] : offers
        ) as Record<string, unknown> | undefined

        const currency =
          (typeof firstOffer?.priceCurrency === 'string' && firstOffer.priceCurrency.trim()) ||
          domData.ogCurrency ||
          null
        const price =
          parsePriceToMinor(firstOffer?.price ?? firstOffer?.lowPrice, currency) ??
          parsePriceToMinor(domData.ogPrice, currency)

        const sku = typeof firstLd?.sku === 'string' ? firstLd.sku.trim() : ''
        const model = typeof firstLd?.model === 'string' ? firstLd.model.trim() : ''
        const gtin =
          (typeof firstLd?.gtin13 === 'string' && firstLd.gtin13.trim()) ||
          (typeof firstLd?.gtin === 'string' && firstLd.gtin.trim()) ||
          ''
        const brand = extractBrandName(firstLd?.brand)
        const availabilityText =
          typeof firstOffer?.availability === 'string' ? firstOffer.availability : ''

        const imageCandidates = extractCandidateUrlsFromHtml(rawHtml, finalUrl).slice(0, 10)

        return {
          url: candidate.url,
          finalUrl,
          domain: new URL(finalUrl).hostname,
          title: domData.title || candidate.title,
          description: domData.description || candidate.snippet,
          textExcerpt: domData.textExcerpt || '',
          brand,
          model,
          sku,
          gtin,
          price,
          currency: currency ? currency.toUpperCase() : null,
          stock: null,
          availabilityText,
          jsonLdRaw: jsonLdProducts.slice(0, 2),
          imageCandidates,
          blocked: false,
        }
      } finally {
        signal?.removeEventListener('abort', onAbort)
      }
    } catch (err) {
      if (signal?.aborted) throw new Error('CANCELLED')
      const msg = err instanceof Error ? err.message : 'EXTRACTION_ERROR'
      return empty(msg === 'PRIVATE_IP' || msg === 'PRIVATE_HOST' || msg === 'UNSAFE_PROTOCOL', msg)
    } finally {
      await context.close().catch(() => undefined)
    }
  }

  async extractPages(candidates: SearchCandidate[], signal?: AbortSignal): Promise<ExtractedPageData[]> {
    if (!candidates.length) return []
    const browser = await chromium.launch({ headless: true })
    const results: ExtractedPageData[] = []

    try {
      for (let i = 0; i < candidates.length; i += MAX_CONCURRENT_PAGES) {
        if (signal?.aborted) throw new Error('CANCELLED')
        const batch = candidates.slice(i, i + MAX_CONCURRENT_PAGES)
        const batchResults = await Promise.all(
          batch.map((c) => this.extractSinglePage(browser, c, signal)),
        )
        results.push(...batchResults)
      }
      return results
    } finally {
      await browser.close().catch(() => undefined)
    }
  }
}
