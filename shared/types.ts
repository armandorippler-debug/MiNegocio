import type { Permission } from './permissions'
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

export interface HeroSlide {
  id: string
  heroBgMode?: 'gradient' | 'solid' | 'image'
  heroImage?: string | null
  heroAlign?: 'left' | 'center' | 'right'
  heroScrim?: 'light' | 'medium' | 'strong'
  heroKicker?: string | null
  heroTitle?: string | null
  heroSubtitle?: string | null
  heroCta?: string | null
}

export interface PromoSlide {
  id: string
  promoProductId?: string | null
  promoImageMode?: 'product' | 'custom'
  promoImage?: string | null
  promoBgColor?: string | null
  promoTextColor?: string | null
  promoUseGradient?: boolean
  promoKicker?: string | null
  promoTitle?: string | null
  promoSub?: string | null
  promoCta?: string | null
}

export interface ExchangeRatesMap {
  brlToPyg: number
  usdToPyg: number
  usdToBrl: number
}

export interface ExchangeRateConfig {
  enabled: boolean
  showInStorefront: boolean
  secondaryCurrency: Currency
  rates: ExchangeRatesMap
}

export interface CompanySettings {
  theme: 'light' | 'dark'
  domain: string | null
  logo: string | null
  logoWide?: string | null
  panelLogo?: string | null
  panelPrimaryColor?: string | null
  panelHoverColor?: string | null
  panelTextColor?: string | null
  favicon?: string | null
  showStoreName?: boolean
  exchangeRates?: ExchangeRateConfig
  headerBgColor?: string | null
  headerTextColor?: string | null
  heroBanners?: string[]
  heroSlides?: HeroSlide[]
  heroAlign?: 'left' | 'center' | 'right'
  heroBgMode?: 'gradient' | 'solid' | 'image'
  heroScrim?: 'light' | 'medium' | 'strong'
  heroKicker?: string | null
  heroTitle?: string | null
  heroSubtitle?: string | null
  heroCta?: string | null
  promoBgColor?: string | null
  promoTextColor?: string | null
  promoUseGradient?: boolean
  promoKicker?: string | null
  promoTitle?: string | null
  promoSub?: string | null
  promoCta?: string | null
  promoImage?: string | null
  promoProductId?: string | null
  promoImageMode?: 'product' | 'custom'
  promoSlides?: PromoSlide[]
  primaryColor: string
  secondaryColor: string
  contactInfo: {
    phone: string
    whatsapp: string
    email: string
    address: string
  }
  featuredProducts: string[]
  homepageSections: string[]
  brandMode?: 'multi' | 'single'
}

export interface Company {
  id: string
  name: string
  slug: string
  legalName: string
  taxId: string
  country: string
  address: string
  phone: string
  whatsapp: string
  email: string
  language: Language
  currency: Currency
  timezone: string
  domain: string | null
  subdomain: string
  plan: string
  subscriptionStatus: 'active' | 'suspended' | 'cancelled' | 'expired'
  limits: {
    storage: number
    products: number
    sellers: number
    users: number
    modules: string[]
    additionalResources: string[]
  }
  adminUserId: string | null
  regionalSettings: RegionalSettings
  settings: CompanySettings
  status: CompanyStatus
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
  permissions: Permission[]
  customPermissions?: Permission[]
  roleIds?: string[]
  invitePending?: boolean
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
  productUrl?: string | null
  imageSources?: Array<{ url: string; originalUrl?: string; source?: string }>
  variants: ProductVariant[]
  attributes: Record<string, string>
  translations?: Partial<Record<Language, { name?: string; description?: string }>>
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
  image?: string | null
  active?: boolean
  translations?: Partial<Record<Language, { name: string }>>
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

export type OrderPaymentMethod = 'cash' | 'transfer' | 'pix' | 'card' | 'other'
export type OrderPaymentStatus = 'unpaid' | 'partial' | 'paid'

export interface OrderPayment {
  id: string
  amount: number
  method: OrderPaymentMethod
  note?: string | null
  recordedBy: string
  recordedAt: string
}

export interface OrderInstallment {
  id: string
  number: number
  amount: number
  dueDate: string
  status: 'pending' | 'paid'
  paidAt?: string | null
  paymentId?: string | null
}

export interface OrderInvoiceRecord {
  invoiceNumber: string
  invoicedAt: string
  invoiceStatus: 'cancelled' | 'credited'
  cancelledAt: string
  reason: string
  creditNoteNumber?: string | null
  paymentCondition?: 'cash' | 'credit'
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
  invoiced?: boolean
  invoiceNumber?: string | null
  invoicedAt?: string | null
  invoiceStatus?: 'active' | 'cancelled' | 'credited'
  invoiceCancelledAt?: string | null
  invoiceCancellationReason?: string | null
  creditNoteNumber?: string | null
  invoiceHistory?: OrderInvoiceRecord[]
  paymentCondition?: 'cash' | 'credit'
  paymentStatus?: OrderPaymentStatus
  paidAmount?: number
  dueDate?: string | null
  payments?: OrderPayment[]
  installments?: OrderInstallment[]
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

export type { Permission }

export interface Role {
  id: string
  companyId: string
  name: string
  description: string
  permissions: Permission[]
  isSystem: boolean
  createdAt: string
  updatedAt: string
}

export interface Employee {
  id: string
  companyId: string
  userId: string
  roleIds: string[]
  status: 'active' | 'inactive'
  language: Language
  createdAt: string
  updatedAt: string
}

export interface CompanyPlan {
  id: string
  companyId: string
  planId: string
  startDate: string
  endDate: string
  renewalDate: string
  status: 'active' | 'expired' | 'cancelled'
  createdAt: string
  updatedAt: string
}

export interface Subscription {
  id: string
  companyId: string
  planId: string
  status: 'active' | 'suspended' | 'cancelled' | 'expired'
  startDate: string
  endDate: string
  renewalDate: string
  storageUsed: number
  productsCount: number
  usersCount: number
  modulesEnabled: string[]
  createdAt: string
  updatedAt: string
}

export interface DemoAccount {
  id: string
  email: string
  password: string
  role: UserRole
  companyId: string | null
  name: string
  permissions: Permission[]
}