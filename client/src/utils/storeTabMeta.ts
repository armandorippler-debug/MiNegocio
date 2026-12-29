import { useEffect } from 'react'

export function useStoreTabMeta(title?: string | null, iconUrl?: string | null) {
  useEffect(() => {
    if (!title) return
    const prevTitle = document.title
    document.title = title

    const existing = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
    const prevHref = existing?.getAttribute('href') ?? null
    let created: HTMLLinkElement | null = null

    if (iconUrl) {
      if (existing) {
        existing.href = iconUrl
      } else {
        created = document.createElement('link')
        created.rel = 'icon'
        created.href = iconUrl
        document.head.appendChild(created)
      }
    }

    return () => {
      document.title = prevTitle
      if (created) {
        created.remove()
      } else if (existing && prevHref !== null) {
        existing.href = prevHref
      }
    }
  }, [title, iconUrl])
}
