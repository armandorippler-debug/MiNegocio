import { randomUUID } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MAX_IMAGE_BYTES = 3 * 1024 * 1024
const MAX_HTML_BYTES = 2 * 1024 * 1024
const FETCH_TIMEOUT_MS = 8000
const MAX_REDIRECTS = 3

const UPLOADS_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads')

export interface ResolvedImage {
  url: string
  originalUrl: string
  source: 'direct' | 'json_ld' | 'open_graph' | 'html_gallery' | 'upload'
  mime: string
  stored: boolean
}

function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase()
  if (lower === '::1' || lower === '::') return true
  if (lower.startsWith('::ffff:')) {
    return isPrivateIp(lower.slice(7))
  }
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true
  }
  const parts = lower.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return isIP(lower) === 6 ? false : true
  }
  const [a, b] = parts
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new Error('INVALID_URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('UNSAFE_PROTOCOL')
  }
  if (parsed.username || parsed.password) {
    throw new Error('CREDENTIALS_NOT_ALLOWED')
  }
  const host = parsed.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('PRIVATE_HOST')
  }
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error('PRIVATE_IP')
    return parsed
  }
  const records = await lookup(host, { all: true })
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('PRIVATE_IP')
  }
  return parsed
}

async function safeFetch(rawUrl: string, accept: string): Promise<{ res: Response; finalUrl: string }> {
  let currentUrl = rawUrl
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    let res: Response
    try {
      res = await fetch(safeUrl.href, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'MiNegocioCatalogBot/1.0',
          Accept: accept,
        },
      })
    } finally {
      clearTimeout(timer)
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) throw new Error('REDIRECT_WITHOUT_LOCATION')
      currentUrl = new URL(location, safeUrl).href
      continue
    }
    return { res, finalUrl: safeUrl.href }
  }
  throw new Error('TOO_MANY_REDIRECTS')
}

function detectImageMime(buf: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png'
  }
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp'
  }
  return null
}

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png'
  if (mime === 'image/webp') return 'webp'
  return 'jpg'
}

async function readBoundedBytes(res: Response, maxBytes: number): Promise<Uint8Array> {
  const lenHeader = Number(res.headers.get('content-length') || 0)
  if (lenHeader > maxBytes) throw new Error('PAYLOAD_TOO_LARGE')
  const reader = res.body?.getReader()
  if (!reader) return new Uint8Array(0)
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        throw new Error('PAYLOAD_TOO_LARGE')
      }
      chunks.push(value)
    }
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

export function saveImageBuffer(
  companyId: string,
  bytes: Uint8Array,
  mime: 'image/jpeg' | 'image/png' | 'image/webp',
  baseUrl: string,
): string {
  const safeCompany = companyId.replace(/[^a-zA-Z0-9_-]/g, '')
  const dir = join(UPLOADS_ROOT, safeCompany)
  mkdirSync(dir, { recursive: true })
  const fileName = `${randomUUID()}.${extForMime(mime)}`
  writeFileSync(join(dir, fileName), bytes)
  return `${baseUrl}/uploads/${safeCompany}/${fileName}`
}

export function storeDataUrlImage(companyId: string, dataUrl: string, baseUrl: string): string {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim(),
  )
  if (!match) throw new Error('INVALID_IMAGE_DATA')
  const bytes = Uint8Array.from(Buffer.from(match[2], 'base64'))
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('PAYLOAD_TOO_LARGE')
  }
  const mime = detectImageMime(bytes)
  if (!mime) throw new Error('INVALID_IMAGE_BYTES')
  return saveImageBuffer(companyId, bytes, mime, baseUrl)
}

export async function validateAndMaybeStoreImage(
  rawUrl: string,
  options: {
    companyId: string
    baseUrl: string
    storeLocally: boolean
    source: ResolvedImage['source']
  },
): Promise<ResolvedImage | null> {
  try {
    const { res, finalUrl } = await safeFetch(rawUrl, 'image/webp,image/png,image/jpeg,image/*;q=0.8')
    if (!res.ok) return null
    const ct = (res.headers.get('content-type') || '').toLowerCase()
    if (ct && !ct.startsWith('image/') && !ct.includes('octet-stream')) return null
    const bytes = await readBoundedBytes(res, MAX_IMAGE_BYTES)
    const mime = detectImageMime(bytes)
    if (!mime) return null
    const storedUrl = options.storeLocally
      ? saveImageBuffer(options.companyId, bytes, mime, options.baseUrl)
      : finalUrl
    return {
      url: storedUrl,
      originalUrl: finalUrl,
      source: options.source,
      mime,
      stored: options.storeLocally,
    }
  } catch {
    return null
  }
}

const NOISE_PATTERN =
  /(logo|icon|favicon|sprite|avatar|badge|payment|visa|mastercard|paypal|pixel|1x1|blank|placeholder|spinner|loader|banner-ads|\.svg(?:$|\?)|\.ico(?:$|\?))/i

function collectJsonLdImages(node: unknown, out: string[]) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdImages(item, out)
    return
  }
  const rec = node as Record<string, unknown>
  if (rec.image) {
    if (typeof rec.image === 'string') out.push(rec.image)
    else if (Array.isArray(rec.image)) {
      for (const item of rec.image) {
        if (typeof item === 'string') out.push(item)
        else if (item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string') {
          out.push((item as { url: string }).url)
        }
      }
    } else if (typeof rec.image === 'object' && typeof (rec.image as { url?: unknown }).url === 'string') {
      out.push((rec.image as { url: string }).url)
    }
  }
  if (rec['@graph']) collectJsonLdImages(rec['@graph'], out)
}

function pickBestSrcset(srcset: string): string[] {
  return srcset
    .split(',')
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter(Boolean)
    .reverse()
}

export function extractCandidateUrlsFromHtml(
  html: string,
  pageUrl: string,
): Array<{ url: string; source: ResolvedImage['source'] }> {
  const candidates: Array<{ url: string; source: ResolvedImage['source'] }> = []
  const seen = new Set<string>()

  const pushCandidate = (raw: string | undefined, source: ResolvedImage['source']) => {
    if (!raw) return
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('data:') || NOISE_PATTERN.test(trimmed)) return
    try {
      const abs = new URL(trimmed, pageUrl).href
      if (!/^https?:\/\//i.test(abs) || NOISE_PATTERN.test(abs) || seen.has(abs)) return
      seen.add(abs)
      candidates.push({ url: abs, source })
    } catch {
      // ignore invalid URL
    }
  }

  // 1. JSON-LD
  const jsonLdRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m: RegExpExecArray | null
  while ((m = jsonLdRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1])
      const imgs: string[] = []
      collectJsonLdImages(parsed, imgs)
      for (const img of imgs) pushCandidate(img, 'json_ld')
    } catch {
      // ignore malformed JSON-LD
    }
  }

  // 2. Open Graph & Twitter meta tags
  const metaRe = /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image)["'][^>]*>/gi
  while ((m = metaRe.exec(html)) !== null) {
    const contentMatch = /content=["']([^"']+)["']/i.exec(m[0])
    if (contentMatch) pushCandidate(contentMatch[1], 'open_graph')
  }

  // 3. <img> tags (data-src, data-lazy-src, srcset, src)
  const imgRe = /<img\b[^>]*>/gi
  while ((m = imgRe.exec(html)) !== null) {
    const tag = m[0]
    const dataSrc = /(?:data-src|data-lazy-src|data-original)=["']([^"']+)["']/i.exec(tag)
    if (dataSrc) pushCandidate(dataSrc[1], 'html_gallery')
    const srcset = /srcset=["']([^"']+)["']/i.exec(tag)
    if (srcset) {
      for (const u of pickBestSrcset(srcset[1])) pushCandidate(u, 'html_gallery')
    }
    const src = /\bsrc=["']([^"']+)["']/i.exec(tag)
    if (src) pushCandidate(src[1], 'html_gallery')
  }

  return candidates
}

export async function extractImagesFromProductPage(
  productUrl: string,
  options: { companyId: string; baseUrl: string; storeLocally: boolean },
): Promise<{ images: ResolvedImage[]; blocked: boolean; reason?: string }> {
  let html: string
  let finalPageUrl: string
  try {
    const { res, finalUrl } = await safeFetch(
      productUrl,
      'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
    )
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return { images: [], blocked: true, reason: `HTTP_${res.status}` }
    }
    if (!res.ok) {
      return { images: [], blocked: false, reason: `HTTP_${res.status}` }
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase()
    if (!ct.includes('text/html') && !ct.includes('application/xhtml+xml')) {
      return { images: [], blocked: false, reason: 'NOT_HTML' }
    }
    const bytes = await readBoundedBytes(res, MAX_HTML_BYTES)
    html = new TextDecoder().decode(bytes)
    finalPageUrl = finalUrl
  } catch (err) {
    return {
      images: [],
      blocked: false,
      reason: err instanceof Error ? err.message : 'FETCH_ERROR',
    }
  }

  const candidates = extractCandidateUrlsFromHtml(html, finalPageUrl).slice(0, 8)
  const resolved: ResolvedImage[] = []
  for (const cand of candidates) {
    if (resolved.length >= 4) break
    const img = await validateAndMaybeStoreImage(cand.url, {
      ...options,
      source: cand.source,
    })
    if (img) resolved.push(img)
  }
  return { images: resolved, blocked: false }
}
