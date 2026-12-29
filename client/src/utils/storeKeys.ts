export function cartStorageKey(slug: string | undefined, userId?: string | null) {
  return `mn-cart-${slug ?? ''}-${userId || 'guest'}`
}

export function favoritesStorageKey(slug: string | undefined, userId?: string | null) {
  return `mn-favorites-${slug ?? ''}-${userId || 'guest'}`
}
