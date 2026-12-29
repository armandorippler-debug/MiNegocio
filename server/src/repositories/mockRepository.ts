import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type {
  User,
  Company,
  Employee,
  Role,
  Product,
  Customer,
  Order,
  Quote,
  Category,
  Plan,
  Subscription,
  ActivityLog,
  CompanyPlan,
} from '../../../shared/types.ts'

type Row = { id: string; createdAt: string; updatedAt: string }
type New<T> = Omit<T, keyof Row | 'companyId'>
class Repository<T extends Row> {
  private rows = new Map<string, T>()
  seed(items: T[]) {
    for (const item of items) this.rows.set(item.id, structuredClone(item))
  }
  exportRows() {
    return [...this.rows.values()]
  }
  replaceAll(items: T[]) {
    this.rows.clear()
    this.seed(items)
  }
  get(id: string) {
    return structuredClone(this.rows.get(id))
  }
  list() {
    return structuredClone([...this.rows.values()])
  }
  create(data: Omit<T, keyof Row>) {
    const now = new Date().toISOString()
    const item = { ...data, id: randomUUID(), createdAt: now, updatedAt: now } as T
    this.seed([item])
    persistState()
    return item
  }
  update(id: string, patch: Partial<New<T>>) {
    const item = this.get(id)
    if (!item) return
    const updated = { ...item, ...patch, id, createdAt: item.createdAt, updatedAt: new Date().toISOString() }
    if ('companyId' in item) Object.assign(updated, { companyId: item.companyId })
    this.seed([updated])
    persistState()
    return updated
  }
  delete(id: string) {
    const removed = this.rows.delete(id)
    if (removed) persistState()
    return removed
  }
}

class TenantRepository<T extends Row & { companyId: string | null }> {
  private data = new Repository<T>()
  seed(items: T[]) {
    this.data.seed(items)
  }
  exportRows() {
    return this.data.exportRows()
  }
  replaceAll(items: T[]) {
    this.data.replaceAll(items)
  }
  forCompany(companyId: string) {
    if (!companyId) throw Error('Missing tenant')
    const list = () => this.data.list().filter((x) => x.companyId === companyId)
    const get = (id: string) => {
      const row = this.data.get(id)
      return row?.companyId === companyId ? row : undefined
    }
    return {
      list,
      get,
      create: (data: New<T>) => this.data.create({ ...data, companyId } as Omit<T, keyof Row>),
      update: (id: string, patch: Partial<New<T>>) => (get(id) ? this.data.update(id, patch) : undefined),
      delete: (id: string) => !!get(id) && this.data.delete(id),
    }
  }
}
const companyRows = new Repository<Company>()
export const companies = {
  get: (id: string) => companyRows.get(id),
  list: () => companyRows.list(),
  create: (data: New<Company>) => companyRows.create(data),
  update: (id: string, data: Partial<New<Company>>) => companyRows.update(id, data),
  forCompany: (companyId: string) => ({
    get: (id: string) => (id === companyId ? companyRows.get(id) : undefined),
    update: (id: string, data: Partial<New<Company>>) =>
      id === companyId ? companyRows.update(id, data) : undefined,
  }),
}
export const plans = new Repository<Plan>()
export const platformUsers = new Repository<User>()
const users = new TenantRepository<User>(),
  employees = new TenantRepository<Employee>(),
  roles = new TenantRepository<Role>()
const customers = new TenantRepository<Customer>(),
  products = new TenantRepository<Product>(),
  categories = new TenantRepository<Category>()
const orders = new TenantRepository<Order>(),
  quotes = new TenantRepository<Quote>(),
  subscriptions = new TenantRepository<Subscription>()
const companyPlans = new TenantRepository<CompanyPlan>()
const activityLogs = new TenantRepository<ActivityLog & { updatedAt: string }>()
export function tenant(id: string) {
  return {
    users: users.forCompany(id),
    employees: employees.forCompany(id),
    roles: roles.forCompany(id),
    customers: customers.forCompany(id),
    products: products.forCompany(id),
    categories: categories.forCompany(id),
    orders: orders.forCompany(id),
    quotes: quotes.forCompany(id),
    subscriptions: subscriptions.forCompany(id),
    companyPlans: companyPlans.forCompany(id),
    activityLogs: activityLogs.forCompany(id),
  }
}
const MOCK_STATE_URL = new URL('../../.mock-state.json', import.meta.url)
let hydrating = false

function persistState() {
  if (hydrating || process.env.MOCK_PERSIST !== '1') return
  const snapshot = {
    companyRows: companyRows.exportRows(),
    plans: plans.exportRows(),
    platformUsers: platformUsers.exportRows(),
    users: users.exportRows(),
    employees: employees.exportRows(),
    roles: roles.exportRows(),
    customers: customers.exportRows(),
    products: products.exportRows(),
    categories: categories.exportRows(),
    orders: orders.exportRows(),
    quotes: quotes.exportRows(),
    subscriptions: subscriptions.exportRows(),
    companyPlans: companyPlans.exportRows(),
    activityLogs: activityLogs.exportRows(),
  }
  writeFileSync(MOCK_STATE_URL, JSON.stringify(snapshot, null, 2), 'utf8')
}

function hydrateState(): boolean {
  if (process.env.MOCK_PERSIST !== '1' || !existsSync(MOCK_STATE_URL)) return false
  try {
    const raw = JSON.parse(readFileSync(MOCK_STATE_URL, 'utf8'))
    if (!raw || typeof raw !== 'object') return false
    hydrating = true
    if (Array.isArray(raw.companyRows)) companyRows.replaceAll(raw.companyRows)
    if (Array.isArray(raw.plans)) plans.replaceAll(raw.plans)
    if (Array.isArray(raw.platformUsers)) platformUsers.replaceAll(raw.platformUsers)
    if (Array.isArray(raw.users)) users.replaceAll(raw.users)
    if (Array.isArray(raw.employees)) employees.replaceAll(raw.employees)
    if (Array.isArray(raw.roles)) roles.replaceAll(raw.roles)
    if (Array.isArray(raw.customers)) customers.replaceAll(raw.customers)
    if (Array.isArray(raw.products)) products.replaceAll(raw.products)
    if (Array.isArray(raw.categories)) categories.replaceAll(raw.categories)
    if (Array.isArray(raw.orders)) orders.replaceAll(raw.orders)
    if (Array.isArray(raw.quotes)) quotes.replaceAll(raw.quotes)
    if (Array.isArray(raw.subscriptions)) subscriptions.replaceAll(raw.subscriptions)
    if (Array.isArray(raw.companyPlans)) companyPlans.replaceAll(raw.companyPlans)
    if (Array.isArray(raw.activityLogs)) activityLogs.replaceAll(raw.activityLogs)
    return true
  } catch {
    return false
  } finally {
    hydrating = false
  }
}

export function seed(mock: typeof import('../../../shared/mockData.ts')) {
  if (hydrateState()) return
  hydrating = true
  try {
    companyRows.seed(mock.COMPANIES)
    plans.seed(mock.PLANS)
    platformUsers.seed(mock.USERS.filter((u) => u.role === 'super_admin'))
    users.seed(mock.USERS.filter((u) => u.companyId))
    employees.seed(
      mock.EMPLOYEES.filter((e) => mock.USERS.some((u) => u.id === e.userId && u.role === 'employee')),
    )
    roles.seed(mock.ROLES)
    categories.seed(mock.CATEGORIES)
    products.seed(mock.PRODUCTS)
    subscriptions.seed(mock.SUBSCRIPTIONS)
    companyPlans.seed(mock.COMPANY_PLANS)
    activityLogs.seed(mock.ACTIVITY_LOGS.map((log) => ({ ...log, updatedAt: log.createdAt })))
  } finally {
    hydrating = false
  }
  persistState()
}
