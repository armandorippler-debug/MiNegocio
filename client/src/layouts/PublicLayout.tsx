import { type ReactNode } from 'react'

const PublicLayout = ({ children }: { children: ReactNode }) => {
  return (
    <div className="public-layout">
      {children}
    </div>
  )
}

export default PublicLayout