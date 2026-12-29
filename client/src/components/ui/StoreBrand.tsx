import { Store } from 'lucide-react'

interface StoreBrandProps {
  name: string
  logo?: string | null
  logoWide?: string | null
  showStoreName?: boolean
  hideName?: boolean
  iconSize?: number
}

export function StoreBrand({
  name,
  logo,
  logoWide,
  showStoreName = true,
  hideName = false,
  iconSize = 21,
}: StoreBrandProps) {
  const hasSquare = Boolean(logo)
  const hasWide = Boolean(logoWide)
  const shouldShowName = !hideName && showStoreName

  return (
    <>
      {hasSquare && (
        <span className="sf-brand-square">
          <img src={logo!} alt={name} />
        </span>
      )}
      {hasWide && <img className="sf-brand-wide" src={logoWide!} alt={name} />}
      {!hasSquare && !hasWide && (
        <span>
          <Store size={iconSize} />
        </span>
      )}
      {shouldShowName && <strong>{name}</strong>}
    </>
  )
}
