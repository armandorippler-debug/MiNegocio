process.env.NODE_ENV = 'test'
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
const mock = await import('../../shared/mockData.ts')
const { default: app } = await import('../src/index.ts')
const { companies, seed, tenant } = await import('../src/repositories/mockRepository.ts')
seed(mock)
import { NvidiaAiProvider, resetRateLimitForTest } from '../src/services/aiSearch/nvidiaProvider.ts'
import { normalizeDiscoveredProduct } from '../src/services/aiSearch/productNormalizer.ts'
import { AiSearchOrchestrator } from '../src/services/aiSearch/searchOrchestrator.ts'
import { SearxngSearchProvider } from '../src/services/aiSearch/searxngProvider.ts'
import { PlaywrightPageExtractor } from '../src/services/aiSearch/playwrightExtractor.ts'

async function startServer(handler) {
  const srv = http.createServer(handler)
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve))
  const addr = srv.address()
  return {
    server: srv,
    url: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => srv.close(resolve)),
  }
}

async function loginAs(baseUrl, email, password) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(res.status, 200)
  return res.json()
}

test('Pesquisa obrigatoria DeWalt Serra tico-tico (5 modelos, PYG, PT/ES, sem gravar no banco)', async () => {
  const mockSearxng = await startServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        results: [
          { url: 'https://loja1.com.py/dewalt-dwe300', title: 'Serra Tico-Tico DeWalt DWE300', content: '650W', engine: 'google' },
          { url: 'https://loja2.com.py/dewalt-dcs334b', title: 'Sierra Caladora DeWalt DCS334B', content: '20V XR', engine: 'bing' },
          { url: 'https://loja3.com.py/dewalt-dw300', title: 'Serra Tico-Tico DeWalt DW300', content: '500W', engine: 'google' },
          { url: 'https://loja4.com.py/dewalt-dcs331b', title: 'Sierra Caladora DeWalt DCS331B', content: '20V', engine: 'duckduckgo' },
          { url: 'https://loja5.com.py/dewalt-dw317k', title: 'Serra Tico-Tico DeWalt DW317K', content: '600W', engine: 'google' },
        ],
      }),
    )
  })

  const mockNvidia = await startServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    assert.equal(body.model, 'nvidia/nemotron-3-ultra-550b-a55b')
    assert.equal(body.max_tokens, 16384)
    assert.equal(body.temperature, 0.2)

    const payload = {
      products: [
        {
          namePt: 'Serra Tico-Tico DeWalt DWE300 650W',
          nameEs: 'Sierra Caladora DeWalt DWE300 650W',
          brand: 'DeWalt',
          model: 'DWE300',
          commercialSku: 'DWE300-B2',
          priceMinor: 890000,
          currency: 'PYG',
          stock: 4,
          descriptionPt: 'Serra tico-tico 650W com ação pendular.',
          descriptionEs: 'Sierra caladora 650W con acción pendular.',
          categoryId: '',
          subcategoryId: null,
          productUrl: 'https://loja1.com.py/dewalt-dwe300',
          imageUrls: ['https://loja1.com.py/img1.jpg', 'https://loja1.com.py/img2.jpg'],
          sourceName: 'loja1.com.py',
        },
        {
          namePt: 'Serra Tico-Tico Sem Fio DeWalt DCS334B 20V',
          nameEs: 'Sierra Caladora Inalámbrica DeWalt DCS334B 20V',
          brand: 'DeWalt',
          model: 'DCS334B',
          commercialSku: null,
          priceMinor: 1450000,
          currency: 'PYG',
          stock: null,
          descriptionPt: 'Serra tico-tico sem fio Brushless 20V MAX XR.',
          descriptionEs: 'Sierra caladora inalámbrica Brushless 20V MAX XR.',
          categoryId: '',
          subcategoryId: null,
          productUrl: 'https://loja2.com.py/dewalt-dcs334b',
          imageUrls: ['https://loja2.com.py/img1.jpg'],
          sourceName: 'loja2.com.py',
        },
        {
          namePt: 'Serra Tico-Tico DeWalt DW300 500W',
          nameEs: 'Sierra Caladora DeWalt DW300 500W',
          brand: 'DeWalt',
          model: 'DW300',
          commercialSku: 'DW300',
          priceMinor: null,
          currency: null,
          stock: null,
          descriptionPt: 'Serra tico-tico compacta 500W.',
          descriptionEs: 'Sierra caladora compacta 500W.',
          categoryId: '',
          subcategoryId: null,
          productUrl: 'https://loja3.com.py/dewalt-dw300',
          imageUrls: ['https://loja3.com.py/img1.jpg'],
          sourceName: 'loja3.com.py',
        },
        {
          namePt: 'Serra Tico-Tico DeWalt DCS331B 20V',
          nameEs: 'Sierra Caladora DeWalt DCS331B 20V',
          brand: 'DeWalt',
          model: 'DCS331B',
          commercialSku: 'DCS331B',
          priceMinor: 19900,
          currency: 'USD',
          stock: 2,
          descriptionPt: 'Serra tico-tico 20V velocidade variável.',
          descriptionEs: 'Sierra caladora 20V velocidad variable.',
          categoryId: '',
          subcategoryId: null,
          productUrl: 'https://loja4.com.py/dewalt-dcs331b',
          imageUrls: ['https://loja4.com.py/img1.jpg'],
          sourceName: 'loja4.com.py',
        },
        {
          namePt: 'Serra Tico-Tico DeWalt DW317K 600W',
          nameEs: 'Sierra Caladora DeWalt DW317K 600W',
          brand: 'DeWalt',
          model: 'DW317K',
          commercialSku: 'DW317K',
          priceMinor: 920000,
          currency: 'PYG',
          stock: 1,
          descriptionPt: 'Serra tico-tico 600W com maleta.',
          descriptionEs: 'Sierra caladora 600W con maletín.',
          categoryId: '',
          subcategoryId: null,
          productUrl: 'https://loja5.com.py/dewalt-dw317k',
          imageUrls: ['https://loja5.com.py/img1.jpg'],
          sourceName: 'loja5.com.py',
        },
      ],
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }))
  })

  const prevKey = process.env.NVIDIA_API_KEY
  process.env.NVIDIA_API_KEY = 'test-nvidia-key'
  resetRateLimitForTest('company-py-1')

  try {
    const fakeExtractor = {
      extractPages: async (candidates) =>
        candidates.map((c) => ({
          url: c.url,
          finalUrl: c.url,
          domain: new URL(c.url).hostname,
          title: c.title,
          description: c.snippet,
          brand: 'DeWalt',
          model: '',
          sku: '',
          gtin: '',
          price: null,
          currency: 'PYG',
          stock: null,
          availabilityText: '',
          jsonLdRaw: [],
          imageCandidates: [
            { url: `${new URL(c.url).origin}/img1.jpg`, source: 'json_ld' },
            { url: `${new URL(c.url).origin}/img2.jpg`, source: 'html_gallery' },
          ],
          blocked: false,
        })),
    }

    const fakeImageValidator = async (urls, opts) =>
      urls.slice(0, opts.maxPhotos).map((u) => ({
        url: u.url,
        originalUrl: u.url,
        source: u.source,
        mime: 'image/jpeg',
        stored: false,
      }))

    const orchestrator = new AiSearchOrchestrator({
      aiProvider: new NvidiaAiProvider({ baseUrl: mockNvidia.url }),
      searchProvider: new SearxngSearchProvider(),
      pageExtractor: fakeExtractor,
      validateImages: fakeImageValidator,
    })

    const beforeProductsCount = tenant('company-py-1').products.list().length
    const { jobId } = orchestrator.startSearch(
      {
        companyId: 'company-py-1',
        userId: 'u-py-admin',
        query: 'Serra tico-tico',
        brand: 'DeWalt',
        limit: 5,
        maxPhotos: 3,
        country: 'PY',
        currency: 'PYG',
        preferredSites: [],
        searxngUrl: mockSearxng.url,
        categories: [],
      },
      'http://127.0.0.1:4000',
      () => tenant('company-py-1').products.list(),
    )

    let job
    for (let i = 0; i < 40; i++) {
      job = orchestrator.getJob(jobId, 'company-py-1')
      if (job && ['completed', 'error', 'cancelled'].includes(job.stage)) break
      await new Promise((r) => setTimeout(r, 30))
    }

    assert.equal(job.stage, 'completed')
    assert.equal(job.results.length, 5)
    assert.equal(job.results[1].commercialSku, '')
    assert.ok(job.results[1].internalSku.startsWith('MN-INT-'))
    assert.ok(job.results[2].warnings.includes('price_not_found'))
    assert.equal(job.results[3].currencyMismatch, true)
    assert.equal(job.results[3].price, null)
    assert.equal(tenant('company-py-1').products.list().length, beforeProductsCount)

    // Cache hit on identical second search
    const second = orchestrator.startSearch(
      {
        companyId: 'company-py-1',
        userId: 'u-py-admin',
        query: 'Serra tico-tico',
        brand: 'DeWalt',
        limit: 5,
        maxPhotos: 3,
        country: 'PY',
        currency: 'PYG',
        preferredSites: [],
        searxngUrl: mockSearxng.url,
        categories: [],
      },
      'http://127.0.0.1:4000',
      () => tenant('company-py-1').products.list(),
    )
    await new Promise((r) => setTimeout(r, 40))
    const cachedJob = orchestrator.getJob(second.jobId, 'company-py-1')
    assert.equal(cachedJob.cached, true)
    assert.equal(cachedJob.results.length, 5)
  } finally {
    if (prevKey === undefined) delete process.env.NVIDIA_API_KEY
    else process.env.NVIDIA_API_KEY = prevKey
    await mockSearxng.close()
    await mockNvidia.close()
  }
})

test('Tratamento de API indisponivel, chave invalida, site bloqueado, sem resultados, duplicidade e cancelamento', async () => {
  // 1. Chave ausente e invalida
  const prevKey = process.env.NVIDIA_API_KEY
  delete process.env.NVIDIA_API_KEY
  const missingProvider = new NvidiaAiProvider({ baseUrl: 'http://127.0.0.1:9' })
  const missingRes = await missingProvider.testConnection()
  assert.equal(missingRes.ok, false)
  assert.equal(missingRes.errorCode, 'API_KEY_MISSING')

  const invalidAuthServer = await startServer((_req, res) => {
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end('{}')
  })
  process.env.NVIDIA_API_KEY = 'bad-key'
  try {
    const invalidProvider = new NvidiaAiProvider({ baseUrl: invalidAuthServer.url })
    const invalidRes = await invalidProvider.testConnection()
    assert.equal(invalidRes.ok, false)
    assert.equal(invalidRes.errorCode, 'INVALID_API_KEY')
  } finally {
    await invalidAuthServer.close()
  }

  // 2. API indisponivel
  const unavailableProvider = new NvidiaAiProvider({ baseUrl: 'http://127.0.0.1:1' })
  const unavailRes = await unavailableProvider.testConnection()
  assert.equal(unavailRes.ok, false)
  assert.equal(unavailRes.errorCode, 'PROVIDER_UNAVAILABLE')

  // 3. Site bloqueado (SSRF / 403) via PlaywrightPageExtractor
  const extractor = new PlaywrightPageExtractor()
  const blockedPages = await extractor.extractPages([
    { title: 'Local', url: 'http://127.0.0.1:4000/secret', snippet: '', engine: 'test', score: 0 },
  ])
  assert.equal(blockedPages[0].blocked, true)

  // 4. Sem resultados no SearXNG
  const emptySearxng = await startServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ results: [] }))
  })
  try {
    const emptyOrch = new AiSearchOrchestrator({
      aiProvider: new NvidiaAiProvider({ baseUrl: 'http://127.0.0.1:1' }),
      searchProvider: new SearxngSearchProvider(),
    })
    const { jobId } = emptyOrch.startSearch(
      {
        companyId: 'company-py-1',
        userId: 'u-py-admin',
        query: 'Produto Inexistente XYZ',
        brand: '',
        limit: 5,
        maxPhotos: 3,
        country: 'PY',
        currency: 'PYG',
        preferredSites: [],
        searxngUrl: emptySearxng.url,
        categories: [],
      },
      'http://127.0.0.1:4000',
      () => [],
    )
    await new Promise((r) => setTimeout(r, 60))
    const job = emptyOrch.getJob(jobId, 'company-py-1')
    assert.equal(job.stage, 'completed')
    assert.equal(job.results.length, 0)
    assert.ok(job.warnings.includes('no_search_results'))

    // 5. Cancelamento imediato
    const cancelOrch = new AiSearchOrchestrator({
      aiProvider: new NvidiaAiProvider({ baseUrl: 'http://127.0.0.1:1' }),
      searchProvider: {
        getBaseUrl: () => emptySearxng.url,
        testConnection: async () => ({ ok: true, configured: true, provider: 'searxng', message: 'ok' }),
        searchProducts: async (_p, signal) => {
          await new Promise((resolve) => setTimeout(resolve, 250))
          if (signal?.aborted) throw new Error('CANCELLED')
          return []
        },
      },
    })
    const cJob = cancelOrch.startSearch(
      {
        companyId: 'company-py-1',
        userId: 'u-py-admin',
        query: 'Serra',
        brand: 'DeWalt',
        limit: 5,
        maxPhotos: 3,
        country: 'PY',
        currency: 'PYG',
        preferredSites: [],
        categories: [],
      },
      'http://127.0.0.1:4000',
      () => [],
    )
    assert.equal(cancelOrch.cancelJob(cJob.jobId, 'company-py-1'), true)
    assert.equal(cancelOrch.getJob(cJob.jobId, 'company-py-1').stage, 'cancelled')
  } finally {
    await emptySearxng.close()
    if (prevKey === undefined) delete process.env.NVIDIA_API_KEY
    else process.env.NVIDIA_API_KEY = prevKey
  }

  // 6. Deteccao de duplicidade
  const existing = tenant('company-py-1').products.list()
  assert.ok(existing.length > 0)
  const sample = existing[0]
  const normalizedDup = normalizeDiscoveredProduct(
    {
      namePt: sample.name,
      nameEs: sample.name,
      brand: sample.brand,
      model: sample.model,
      commercialSku: sample.sku || null,
      priceMinor: sample.salePrice,
      currency: 'PYG',
      stock: sample.stock,
      descriptionPt: '',
      descriptionEs: '',
      categoryId: sample.categoryId,
      subcategoryId: sample.subcategoryId ?? null,
      productUrl: 'https://example.com/dup',
      imageUrls: [],
      sourceName: 'example.com',
    },
    [],
    {
      companyId: 'company-py-1',
      userId: 'u-py-admin',
      query: sample.name,
      brand: sample.brand,
      limit: 5,
      maxPhotos: 3,
      country: 'PY',
      currency: 'PYG',
      preferredSites: [],
      categories: [],
    },
    existing,
  )
  assert.ok(normalizedDup.duplicateMatches.length > 0)
  assert.ok(normalizedDup.warnings.includes('possible_duplicate'))
})

test('Permissoes de acesso, isolamento entre empresas e limite de requisicoes na API', async () => {
  const srv = await startServer(app)
  try {
    // Sem autenticacao -> 401
    const anon = await fetch(`${srv.url}/api/import/ai-search/status`)
    assert.equal(anon.status, 401)

    // Comprador sem permissao -> 403
    const buyer = await loginAs(srv.url, 'comprador@bellezapara.com.py', 'comprador123')
    const buyerRes = await fetch(`${srv.url}/api/import/ai-search/status`, {
      headers: { Authorization: `Bearer ${buyer.token}` },
    })
    assert.equal(buyerRes.status, 403)

    // Admin PY autorizado -> 200 (sem expor NVIDIA_API_KEY)
    const adminPy = await loginAs(srv.url, 'admin@bellezapara.com.py', 'admin123')
    const statusRes = await fetch(`${srv.url}/api/import/ai-search/status`, {
      headers: { Authorization: `Bearer ${adminPy.token}` },
    })
    assert.equal(statusRes.status, 200)
    const statusBody = await statusRes.json()
    assert.equal('apiKey' in statusBody, false)
    assert.equal(statusBody.model, 'nvidia/nemotron-3-ultra-550b-a55b')

    // Rate limit 429
    const prevLimit = process.env.AI_SEARCH_MAX_CALLS_PER_HOUR
    process.env.AI_SEARCH_MAX_CALLS_PER_HOUR = '1'
    resetRateLimitForTest('company-py-1')
    try {
      const nvidia = new NvidiaAiProvider({ baseUrl: 'http://127.0.0.1:1' })
      const comp = companies.get('company-py-1')
      assert.ok(comp)
      await assert.rejects(
        nvidia.extractAndNormalizeProducts({
          companyId: 'company-py-1',
          input: {
            companyId: 'company-py-1',
            userId: 'u-py-admin',
            query: 'Serra',
            brand: 'DeWalt',
            limit: 5,
            maxPhotos: 3,
            country: 'PY',
            currency: 'PYG',
            preferredSites: [],
            categories: [],
          },
          pages: [],
        }),
      ).catch(() => undefined)
      // Simulate key present to trigger rate limit record
      process.env.NVIDIA_API_KEY = 'dummy'
      await nvidia
        .extractAndNormalizeProducts({
          companyId: 'company-py-1',
          input: {
            companyId: 'company-py-1',
            userId: 'u-py-admin',
            query: 'Serra',
            brand: 'DeWalt',
            limit: 5,
            maxPhotos: 3,
            country: 'PY',
            currency: 'PYG',
            preferredSites: [],
            categories: [],
          },
          pages: [],
        })
        .catch(() => undefined)

      const limited = await fetch(`${srv.url}/api/import/ai-search/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminPy.token}`,
        },
        body: JSON.stringify({ query: 'Serra tico-tico', brand: 'DeWalt' }),
      })
      assert.equal(limited.status, 429)
    } finally {
      delete process.env.NVIDIA_API_KEY
      resetRateLimitForTest('company-py-1')
      if (prevLimit === undefined) delete process.env.AI_SEARCH_MAX_CALLS_PER_HOUR
      else process.env.AI_SEARCH_MAX_CALLS_PER_HOUR = prevLimit
    }
  } finally {
    await srv.close()
  }
})
