import { validateAndMaybeStoreImage, type ResolvedImage } from '../mediaExtractor.ts'
import type { ValidatedImageItem } from './types.ts'

export async function validatePreviewImages(
  candidateUrls: Array<{ url: string; source: ResolvedImage['source'] }>,
  options: { companyId: string; baseUrl: string; maxPhotos: number },
  signal?: AbortSignal,
): Promise<ValidatedImageItem[]> {
  const seen = new Set<string>()
  const validated: ValidatedImageItem[] = []

  for (const item of candidateUrls) {
    if (signal?.aborted) throw new Error('CANCELLED')
    if (validated.length >= options.maxPhotos) break
    const clean = item.url.trim()
    if (!clean || seen.has(clean)) continue
    seen.add(clean)

    const resolved = await validateAndMaybeStoreImage(clean, {
      companyId: options.companyId,
      baseUrl: options.baseUrl,
      // Never store images permanently before user confirmation
      storeLocally: false,
      source: item.source,
    })

    if (!resolved) continue
    if (seen.has(resolved.originalUrl) && resolved.originalUrl !== clean) continue
    seen.add(resolved.originalUrl)

    validated.push({
      url: resolved.url,
      originalUrl: resolved.originalUrl,
      source: resolved.source,
      mime: resolved.mime,
      stored: false,
    })
  }

  return validated
}
