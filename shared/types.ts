export type Language = 'es' | 'pt-BR'

export type Currency = 'PYG' | 'BRL' | 'USD'

export type UserRole = 'super_admin' | 'company_admin' | 'employee' | 'buyer'

export type CompanyStatus = 'active' | 'suspended' | 'cancelled'

export interface RegionalSettings {
  country: string
  language: Language
  currency: Currency
  timezone: string
  dateFormat: string
  numberFormat: string
  taxId: string
}

export interface Company {
  id: string
  name: string
  slug: string
  plan: string
  status: CompanyStatus
  subscription: {
    startDate: string
    endDate: string
    renewalDate: string
  }
  limits: {
    storage: number
    products: number
    sellers: number
    users: number
    modules: string[]
    additionalResources: string[]
  }
  regionalSettings: RegionalSettings
  settings: {
    theme: 'light' | 'dark'
    domain: string | null
  }
  createdAt: string
  updatedAt: string
}

export interface User {
  id: string
  companyId: string | null
  email: string
  role: UserRole
  name: string
  phone: string
  status: 'active' | 'inactive'
  permissions: string[]
  language: Language
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: string
  companyId: string
  name: string
  brand: string
  model: string
  description: string
  categoryId: string
  subcategoryId: string | null
  sku: string
  barcode: string | null
  costPrice: number
  marketPrice: number
  salePrice: number
  promoPrice: number | null
  stock: number
  unit: string
  status: 'published' | 'draft' | 'archived'
  images: string[]
  variants: ProductVariant[]
  attributes: Record<string, string>
  createdAt: string
  updatedAt: string
}

export interface ProductVariant {
  id: string
  productId: string
  name: string
  value: string
  sku: string
  barcode: string | null
  price: number
  stock: number
  image: string | null
}

export interface Category {
  id: string
  companyId: string
  name: string
  parentId: string | null
  slug: string
  createdAt: string
  updatedAt: string
}

export interface Customer {
  id: string
  companyId: string
  name: string
  email: string
  phone: string
  document: string | null
  address: Record<string, string> | null
  createdAt: string
  updatedAt: string
}

export interface OrderItem {
  id: string
  orderId: string
  productId: string
  variantId: string | null
  name: string
  sku: string
  price: number
  quantity: number
  total: number
}

export interface Order {
  id: string
  companyId: string
  customerId: string
  sellerId: string | null
  channel: 'virtual_store' | 'counter' | 'external' | 'admin'
  status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled'
  items: OrderItem[]
  subtotal: number
  discount: number
  total: number
  currency: Currency
  createdAt: string
  updatedAt: string
}

export interface QuoteItem {
  id: string
  quoteId: string
  productId: string
  variantId: string | null
  name: string
  sku: string
  price: number
  quantity: number
  total: number
}

export interface Quote {
  id: string
  companyId: string
  customerId: string
  sellerId: string
  status: 'draft' | 'sent' | 'accepted' | 'expired' | 'converted'
  validUntil: string
  items: QuoteItem[]
  total: number
  convertedToOrderId: string | null
  createdAt: string
  updatedAt: string
}

export interface Plan {
  id: string
  name: string
  price: number
  currency: Currency
  limits: {
    storage: number
    products: number
    sellers: number
    users: number
    modules: string[]
    additionalResources: string[]
  }
  features: string[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface ActivityLog {
  id: string
  companyId: string | null
  userId: string
  action: string
  entity: string
  entityId: string
  metadata: Record<string, unknown> | null
  createdAt: string
}