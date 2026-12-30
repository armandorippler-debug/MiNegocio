import type {
  Company,
  User,
  Role,
  Employee,
  Plan,
  Subscription,
  ActivityLog,
  Product,
  Category,
  Order,
  Quote,
  Customer,
  CompanySettings,
  ExchangeRateConfig,
  Language,
  Currency,
  HeroSlide,
  PromoSlide,
} from '../../../shared/types'

const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (typeof window !== 'undefined'
    ? `http://${window.location.hostname}:4000`
    : 'http://127.0.0.1:4000')

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem('minenegocio-token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (
    response.status === 401 &&
    token &&
    token === sessionStorage.getItem('minenegocio-token') &&
    !path.startsWith('/api/auth/')
  ) {
    window.dispatchEvent(new Event('session-ended'))
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(error.error || `Request failed: ${response.status}`)
  }
  return response.json()
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  session: () => request<User>('/api/auth/session'),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  getInvite: (token: string) =>
    request<{
      companyId: string
      companyName: string
      companyLogo: string | null
      name: string
      email: string
      phone: string
      language: Language
    }>(`/api/auth/invite/${token}`),
  acceptInvite: (token: string, data: { name: string; phone: string; password: string }) =>
    request<{ token: string; user: User }>(`/api/auth/invite/${token}/accept`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  companies: {
    list: () => request<Company[]>('/api/companies'),
    get: (id: string) => request<Company>(`/api/companies/${id}`),
    branding: (id: string) =>
      request<{
        id: string
        name: string
        slug: string
        modules: string[]
        settings: Pick<
          CompanySettings,
          'panelLogo' | 'panelPrimaryColor' | 'panelHoverColor' | 'panelTextColor'
        >
      }>(`/api/companies/${id}/branding`),
    create: (
      data: Pick<
        Company,
        | 'name'
        | 'legalName'
        | 'phone'
        | 'whatsapp'
        | 'address'
        | 'email'
        | 'country'
        | 'taxId'
        | 'slug'
        | 'plan'
      > & {
        logo?: string | null
        logoWide?: string | null
        favicon?: string | null
        showStoreName?: boolean
      },
    ) => request<Company>('/api/companies', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<
        Pick<Company, 'name' | 'legalName' | 'taxId' | 'phone' | 'whatsapp' | 'address' | 'email'>
      > & {
        logo?: string | null
        logoWide?: string | null
        panelLogo?: string | null
        panelPrimaryColor?: string | null
        panelHoverColor?: string | null
        panelTextColor?: string | null
        favicon?: string | null
        showStoreName?: boolean
      },
    ) => request<Company>(`/api/companies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    setStatus: (id: string, status: Company['status']) =>
      request<Company>(`/api/companies/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    setModules: (id: string, modules: string[]) =>
      request<Company>(`/api/companies/${id}/modules`, {
        method: 'PATCH',
        body: JSON.stringify({ modules }),
      }),
    setDomain: (id: string, data: { subdomain: string; domain: string | null }) =>
      request<Company>(`/api/companies/${id}/domain`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    setStorefront: (
      id: string,
      data: {
        primaryColor: string
        secondaryColor: string
        homepageSections: string[]
        featuredProducts?: string[]
        logo?: string | null
        logoWide?: string | null
        favicon?: string | null
        showStoreName?: boolean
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
        brandMode?: 'multi' | 'single'
      },
    ) =>
      request<Company>(`/api/companies/${id}/storefront`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    setExchange: (id: string, data: ExchangeRateConfig) =>
      request<Company>(`/api/companies/${id}/exchange`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },
  users: {
    list: () => request<User[]>('/api/users'),
    get: (id: string) => request<User>(`/api/users/${id}`),
    create: (data: Pick<User, 'name' | 'email' | 'phone' | 'language'>) =>
      request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<User, 'name' | 'phone' | 'language'>>) =>
      request<User>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    invite: (data: {
      name: string
      email: string
      phone: string
      language: Language
      roleIds: string[]
      customPermissions?: string[]
    }) =>
      request<{ user: User; inviteToken: string; invitePath: string }>('/api/users/invite', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    inviteLink: (id: string) =>
      request<{ inviteToken: string; invitePath: string }>(`/api/users/${id}/invite-link`, {
        method: 'POST',
      }),
    setAccess: (id: string, data: { roleIds: string[]; customPermissions?: string[] }) =>
      request<User>(`/api/users/${id}/access`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    setStatus: (id: string, status: 'active' | 'inactive') =>
      request<User>(`/api/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    transfer: (id: string, targetUserId: string) =>
      request<{ ok: boolean; fromUserId: string; toUserId: string }>(`/api/users/${id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/users/${id}`, { method: 'DELETE' }),
  },
  roles: {
    list: () => request<Role[]>('/api/roles'),
    get: (id: string) => request<Role>(`/api/roles/${id}`),
    create: (data: Pick<Role, 'name' | 'description' | 'permissions'>) =>
      request<Role>('/api/roles', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<Role, 'name' | 'description' | 'permissions'>>) =>
      request<Role>(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/roles/${id}`, { method: 'DELETE' }),
  },
  employees: {
    list: () => request<Employee[]>('/api/employees'),
    get: (id: string) => request<Employee>(`/api/employees/${id}`),
    create: (data: Pick<Employee, 'userId' | 'roleIds' | 'language'>) =>
      request<Employee>('/api/employees', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<Employee, 'roleIds' | 'language'>>) =>
      request<Employee>(`/api/employees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    setStatus: (id: string, status: Employee['status']) =>
      request<Employee>(`/api/employees/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/employees/${id}`, { method: 'DELETE' }),
  },
  plans: {
    list: () => request<Plan[]>('/api/plans'),
    get: (id: string) => request<Plan>(`/api/plans/${id}`),
    create: (data: Pick<Plan, 'name' | 'price' | 'currency' | 'limits' | 'features' | 'active'>) =>
      request<Plan>('/api/plans', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<Pick<Plan, 'name' | 'price' | 'currency' | 'limits' | 'features' | 'active'>>,
    ) => request<Plan>(`/api/plans/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  subscriptions: {
    list: () => request<Subscription[]>('/api/subscriptions'),
    get: (id: string) => request<Subscription>(`/api/subscriptions/${id}`),
    update: (id: string, data: Partial<Pick<Subscription, 'planId'>>) =>
      request<Subscription>(`/api/subscriptions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  permissions: {
    list: () => request<Array<{ key: string; label: string; module: string }>>('/api/permissions'),
  },
  audit: {
    list: () => request<ActivityLog[]>('/api/audit'),
  },
  products: {
    list: () => request<Product[]>('/api/products'),
    create: (data: {
      name: string
      brand?: string
      model?: string
      description?: string
      categoryId?: string
      subcategoryId?: string | null
      sku?: string
      barcode?: string | null
      salePrice?: number
      marketPrice?: number
      promoPrice?: number | null
      stock?: number
      status?: Product['status']
      images?: string[]
      variants?: Product['variants']
      attributes?: Record<string, string>
      translations?: Product['translations']
    }) => request<Product>('/api/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<{
        name: string
        brand: string
        model: string
        description: string
        categoryId: string
        subcategoryId: string | null
        sku: string
        barcode: string | null
        salePrice: number
        marketPrice: number
        promoPrice: number | null
        stock: number
        status: Product['status']
        images: string[]
        variants: Product['variants']
        attributes: Record<string, string>
        translations: Product['translations']
      }>,
    ) => request<Product>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/products/${id}`, { method: 'DELETE' }),
    bulkDelete: (ids: string[]) =>
      request<{ deletedIds: string[]; blockedIds: string[] }>('/api/products/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
  },
  categories: {
    list: () => request<Category[]>('/api/categories'),
    create: (data: {
      name: string
      slug: string
      parentId?: string | null
      image?: string | null
      active?: boolean
      translations?: Partial<Record<Language, { name: string }>>
    }) => request<Category>('/api/categories', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<{
        name: string
        slug: string
        parentId: string | null
        image: string | null
        active: boolean
        translations: Partial<Record<Language, { name: string }>>
      }>,
    ) => request<Category>(`/api/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ deleted: boolean }>(`/api/categories/${id}`, { method: 'DELETE' }),
    bulkDelete: (ids: string[]) =>
      request<{ deletedIds: string[]; blockedIds: string[] }>('/api/categories/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
  },
  orders: {
    list: () => request<Order[]>('/api/orders'),
    setStatus: (id: string, status: Order['status']) =>
      request<Order>(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    invoice: (
      id: string,
      data?: {
        invoiceNumber?: string
        paymentCondition?: 'cash' | 'credit'
        dueDate?: string | null
      },
    ) =>
      request<Order>(`/api/orders/${id}/invoice`, {
        method: 'POST',
        body: JSON.stringify(data ?? {}),
      }),
    cancelInvoice: (
      id: string,
      data: { reason: string; mode?: 'auto' | 'cancel_event' | 'credit_note' },
    ) =>
      request<Order>(`/api/orders/${id}/invoice/cancel`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },
  finance: {
    orders: () =>
      request<{
        summary: {
          currency: Currency
          totalSales: number
          totalReceived: number
          totalPending: number
          totalOverdue: number
          counts: { unpaid: number; partial: number; paid: number; overdue: number }
        }
        orders: Array<
          Order & {
            paidAmount: number
            remainingAmount: number
            paymentStatus: 'unpaid' | 'partial' | 'paid'
            isOverdue: boolean
            customerName: string | null
            customerPhone: string | null
            customerEmail: string | null
          }
        >
      }>('/api/finance/orders'),
    recordPayment: (
      orderId: string,
      data: {
        amount: number
        method: 'cash' | 'transfer' | 'pix' | 'card' | 'other'
        note?: string
      },
    ) =>
      request<Order>(`/api/finance/orders/${orderId}/payments`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    removePayment: (orderId: string, paymentId: string) =>
      request<Order>(`/api/finance/orders/${orderId}/payments/${paymentId}`, {
        method: 'DELETE',
      }),
    revertPayment: (orderId: string) =>
      request<Order>(`/api/finance/orders/${orderId}/revert`, {
        method: 'POST',
      }),
    scheduleInstallments: (
      orderId: string,
      data:
        | { count: number; firstDueDate: string; intervalDays?: number }
        | { items: Array<{ amount: number; dueDate: string }> },
    ) =>
      request<Order>(`/api/finance/orders/${orderId}/installments`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateInstallment: (
      orderId: string,
      installmentId: string,
      data: { dueDate: string; amount?: number },
    ) =>
      request<Order>(`/api/finance/orders/${orderId}/installments/${installmentId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    payInstallment: (
      orderId: string,
      installmentId: string,
      data: { method: 'cash' | 'transfer' | 'pix' | 'card' | 'other'; note?: string },
    ) =>
      request<Order>(`/api/finance/orders/${orderId}/installments/${installmentId}/pay`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    clearInstallments: (orderId: string) =>
      request<Order>(`/api/finance/orders/${orderId}/installments`, {
        method: 'DELETE',
      }),
    setDueDate: (
      orderId: string,
      data: { dueDate: string | null; paymentCondition?: 'cash' | 'credit' },
    ) =>
      request<Order>(`/api/finance/orders/${orderId}/due-date`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },
  quotes: {
    list: () => request<Quote[]>('/api/quotes'),
    create: (data: { customerId: string; validUntil?: string }) =>
      request<Quote>('/api/quotes', { method: 'POST', body: JSON.stringify(data) }),
    createFromCart: (data: {
      customerName: string
      customerPhone: string
      customerEmail?: string
      customerAddress?: string
      customerCity?: string
      validUntil?: string
      items: Array<{ productId: string; variantId?: string | null; quantity: number }>
    }) =>
      request<Quote>('/api/quotes/from-cart', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    setStatus: (id: string, status: 'draft' | 'sent' | 'accepted' | 'expired') =>
      request<Quote>(`/api/quotes/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    convertToOrder: (id: string) =>
      request<{ quote: Quote; order: Order }>(`/api/quotes/${id}/convert`, {
        method: 'POST',
      }),
    delete: (id: string) =>
      request<{ deleted: boolean }>(`/api/quotes/${id}`, { method: 'DELETE' }),
    bulkDelete: (ids: string[]) =>
      request<{ deletedIds: string[]; blockedIds: string[] }>('/api/quotes/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
  },
  customers: {
    list: () => request<Customer[]>('/api/customers'),
    create: (data: {
      name: string
      email?: string
      phone?: string
      document?: string | null
      address?: Record<string, string> | null
    }) =>
      request<Customer>('/api/customers', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<{
        name: string
        email: string
        phone: string
        document: string | null
        address: Record<string, string> | null
      }>,
    ) => request<Customer>(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ deleted: boolean }>(`/api/customers/${id}`, { method: 'DELETE' }),
    bulkDelete: (ids: string[]) =>
      request<{ deletedIds: string[]; blockedIds: string[] }>('/api/customers/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }),
  },
  storefront: {
    get: (slug: string, params?: { q?: string; category?: string; brand?: string }) => {
      const search = new URLSearchParams()
      if (params?.q) search.set('q', params.q)
      if (params?.category) search.set('category', params.category)
      if (params?.brand) search.set('brand', params.brand)
      const qs = search.toString()
      return request<{
        store: {
          id: string
          name: string
          slug: string
          country: string
          currency: Currency
          language: Language
          settings: CompanySettings
        }
        categories: Category[]
        products: Omit<Product, 'costPrice'>[]
      }>(`/api/storefront/${slug}${qs ? `?${qs}` : ''}`)
    },
    product: (slug: string, id: string) =>
      request<Omit<Product, 'costPrice'>>(`/api/storefront/${slug}/products/${id}`),
    checkout: (
      slug: string,
      data: {
        customerName: string
        customerPhone: string
        customerEmail?: string
        customerAddress?: string
        customerCity?: string
        items: Array<{ productId: string; variantId?: string | null; quantity: number }>
      },
    ) =>
      request<Order>(`/api/storefront/${slug}/orders`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    register: (
      slug: string,
      data: {
        name: string
        email: string
        phone: string
        password: string
        address?: string
        city?: string
      },
    ) =>
      request<{ token: string; user: User }>(`/api/storefront/${slug}/register`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    login: (slug: string, data: { email: string; password: string }) =>
      request<{ token: string; user: User }>(`/api/storefront/${slug}/login`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },
  buyer: {
    store: () =>
      request<{
        id: string
        name: string
        slug: string
        currency: Currency
        settings: CompanySettings
      }>('/api/buyer/store'),
    orders: () => request<Order[]>('/api/buyer/orders'),
    profile: () =>
      request<{
        name: string
        phone: string
        email: string
        language: Language
        address: Record<string, string> | null
      }>('/api/buyer/profile'),
    updateProfile: (data: {
      name: string
      phone: string
      language: Language
      address?: { street: string; city: string }
    }) => request<User & { address?: Record<string, string> | null }>('/api/buyer/profile', { method: 'PUT', body: JSON.stringify(data) }),
  },
  reports: {
    summary: () =>
      request<{
        currency: Currency
        totalSales: number
        ordersCount: number
        averageTicket: number
        customersCount: number
        productsCount: number
        publishedProducts: number
        byChannel: Record<string, { count: number; total: number }>
        lowStock: Array<{ id: string; name: string; sku: string; stock: number }>
      }>('/api/reports/summary'),
  },
  importData: {
    resolveImages: (data: {
      productUrl?: string | null
      imageUrls?: string[]
      storeLocally?: boolean
      forceExtract?: boolean
    }) =>
      request<{
        images: Array<{
          url: string
          originalUrl: string
          source: string
          mime: string
          stored: boolean
        }>
        blocked: boolean
        reason?: string
      }>('/api/import/resolve-images', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    uploadImage: (dataUrl: string) =>
      request<{ url: string }>('/api/import/upload-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      }),
    products: (
      items: Array<{
        name: string
        brand?: string
        model?: string
        description?: string
        sku?: string
        categoryId?: string
        subcategoryId?: string | null
        productUrl?: string | null
        salePrice?: number
        stock?: number
        images?: string[]
        imageSources?: Array<{ url: string; originalUrl?: string; source?: string }>
        translations?: Partial<Record<Language, { name?: string; description?: string }>>
      }>,
      publish = false,
      storeLocally = true,
    ) =>
      request<{ imported: number; skipped: number }>('/api/import/products', {
        method: 'POST',
        body: JSON.stringify({ items, publish, storeLocally }),
      }),
    categories: (
      items: Array<{
        tempId?: string
        parentTempId?: string | null
        name?: string
        namePt?: string
        nameEs?: string
        level?: number
        slug?: string
        parentName?: string
      }>,
    ) =>
      request<{
        imported: number
        skipped: number
        created: Category[]
        existingCount: number
        rejectedCount: number
        rejected: Array<{ name: string; reason: string }>
      }>('/api/import/categories', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
    aiSearch: {
      status: () =>
        request<{
          configured: boolean
          provider: string
          model: string
          searxngUrl: string
          rateLimit: { used: number; limit: number; remaining: number }
        }>('/api/import/ai-search/status'),
      testConnection: (searxngUrl?: string) =>
        request<{
          nvidia: { ok: boolean; configured: boolean; provider: string; model?: string; latencyMs?: number; errorCode?: string; message: string }
          searxng: { ok: boolean; configured: boolean; provider: string; latencyMs?: number; errorCode?: string; message: string }
        }>('/api/import/ai-search/test-connection', {
          method: 'POST',
          body: JSON.stringify({ ...(searxngUrl ? { searxngUrl } : {}) }),
        }),
      start: (data: {
        query: string
        brand?: string
        limit?: number
        maxPhotos?: number
        categoryId?: string
        subcategoryId?: string | null
        country?: string
        currency?: 'PYG' | 'BRL' | 'USD'
        preferredSites?: string[]
        searxngUrl?: string
      }) =>
        request<{ jobId: string }>('/api/import/ai-search/start', {
          method: 'POST',
          body: JSON.stringify(data),
        }),
      getJob: (jobId: string) =>
        request<{
          jobId: string
          stage: string
          progress: number
          message: string
          cached: boolean
          results: Array<{
            id: string
            namePt: string
            nameEs: string
            brand: string
            model: string
            commercialSku: string
            internalSku: string
            price: number | null
            currency: 'PYG' | 'BRL' | 'USD'
            originalPrice: number | null
            originalCurrency: string | null
            currencyMismatch: boolean
            stock: number | null
            descriptionPt: string
            descriptionEs: string
            categoryId: string
            subcategoryId: string | null
            productUrl: string
            images: string[]
            imageSources: Array<{ url: string; originalUrl?: string; source?: string }>
            sourceName: string
            fetchedAt: string
            duplicateMatches: Array<{ productId: string; name: string; reason: 'sku' | 'brand_model' | 'name' }>
            warnings: string[]
          }>
          warnings: string[]
          error: string | null
          errorCode: string | null
        }>(`/api/import/ai-search/jobs/${jobId}`),
      cancelJob: (jobId: string) =>
        request<{ cancelled: boolean }>(`/api/import/ai-search/jobs/${jobId}/cancel`, {
          method: 'POST',
        }),
    },
  },
}
