# Modelo de Dados — MiNegocio

## Princípio multi-tenant

Todas as coleções pertencem a uma empresa (`companyId`). O isolamento é imposto no backend via middleware que injeta o `companyId` a partir da sessão opaca validada no servidor.

## Entidades principais

### Company (Empresa)
- id: string
- name: string
- slug: string (único, usado em subdomínio/URL)
- plan: string (id do plano)
- status: active | suspended | cancelled
- subscription: { startDate, endDate, renewalDate }
- limits: { storage, products, sellers, users, modules, additionalResources }
- regionalSettings: {
    country: string,
    language: string,
    currency: string,
    timezone: string,
    dateFormat: string,
    numberFormat: string,
    taxId: string
  }
- settings: { theme, domain }
- createdAt, updatedAt

### User (Usuário)
- id: string (Firebase Auth UID)
- companyId: string (null para superadministrador da plataforma)
- email: string
- role: super_admin | company_admin | employee | buyer
- name: string
- phone: string
- status: active | inactive
- permissions: string[] (permissões granulares por módulo e operação)
- language: string (preferência individual: es, pt-BR)
- createdAt, updatedAt

### Product (Produto)
- id: string
- companyId: string
- name: string
- brand: string
- model: string
- description: string
- categoryId: string
- subcategoryId: string
- sku: string
- barcode: string
- costPrice: number
- marketPrice: number
- salePrice: number
- promoPrice: number | null
- stock: number
- unit: string
- status: published | draft | archived
- images: string[]
- variants: Variant[]
- attributes: Record<string, string>
- createdAt, updatedAt

### Variant (Variante)
- id: string
- productId: string
- name: string (ex: "Cor", "Tamanho")
- value: string (ex: "Azul", "P")
- sku: string
- barcode: string
- price: number
- stock: number
- image: string | null

### Category (Categoria)
- id: string
- companyId: string
- name: string
- parentId: string | null (subcategoria)
- slug: string
- createdAt, updatedAt

### Customer (Cliente)
- id: string
- companyId: string
- name: string
- email: string
- phone: string
- document: string | null
- address: object | null
- createdAt, updatedAt

### Order (Pedido)
- id: string
- companyId: string
- customerId: string
- sellerId: string | null
- channel: virtual_store | counter | external | admin
- status: pending | paid | shipped | delivered | cancelled
- items: OrderItem[]
- subtotal: number
- discount: number
- total: number
- currency: string
- createdAt, updatedAt

### OrderItem (Item do pedido)
- id: string
- orderId: string
- productId: string
- variantId: string | null
- name: string (snapshot)
- sku: string (snapshot)
- price: number (snapshot)
- quantity: number
- total: number

### Quote (Orçamento)
- id: string
- companyId: string
- customerId: string
- sellerId: string
- status: draft | sent | accepted | expired | converted
- validUntil: date
- items: QuoteItem[]
- total: number
- convertedToOrderId: string | null
- createdAt, updatedAt

### Plan (Plano de assinatura)
- id: string
- name: string
- price: number (inteiro, menor unidade monetária)
- currency: string (PYG, BRL, USD)
- limits: { storage, products, sellers, users, modules, additionalResources }
- features: string[]
- active: boolean
- createdAt, updatedAt

### ActivityLog (Log de atividades)
- id: string
- companyId: string
- userId: string
- action: string
- entity: string
- entityId: string
- metadata: object | null
- createdAt: date

### Role (Papel)
- id: string
- companyId: string
- name: string
- description: string
- permissions: string[] (permissões granulares por módulo e operação)
- isSystem: boolean (papel pré-definido pelo sistema)
- createdAt, updatedAt

### Employee (Funcionário)
- id: string
- companyId: string
- userId: string (referência ao User)
- roleIds: string[] (um funcionário pode ter múltiplos papéis)
- status: active | inactive
- language: es | pt-BR (preferência individual de idioma)
- createdAt, updatedAt

### CompanyPlan (Plano contratado)
- id: string
- companyId: string
- planId: string (referência ao Plan)
- startDate: string
- endDate: string
- renewalDate: string
- status: active | expired | cancelled
- createdAt, updatedAt

### Subscription (Assinatura)
- id: string
- companyId: string
- planId: string
- status: active | suspended | cancelled | expired
- startDate: string
- endDate: string
- renewalDate: string
- storageUsed: number
- productsCount: number
- usersCount: number
- modulesEnabled: string[]
- createdAt, updatedAt