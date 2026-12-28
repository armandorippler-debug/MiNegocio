import { randomUUID } from 'node:crypto'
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
    return item
  }
  update(id: string, patch: Partial<New<T>>) {
    const item = this.get(id)
    if (!item) return
    const updated = { ...item, ...patch, id, createdAt: item.createdAt, updatedAt: new Date().toISOString() }
    if ('companyId' in item) Object.assign(updated, { companyId: item.companyId })
    this.seed([updated])
    return updated
  }
  delete(id: string) {
    return this.rows.delete(id)
  }
}

class TenantRepository<T extends Row & { companyId: string | null }> {
  private data = new Repository<T>()
  seed(items: T[]) {
    this.data.seed(items)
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
export function seed(mock: typeof import('../../../shared/mockData.ts')) {
  companyRows.seed(mock.COMPANIES)
  plans.seed(mock.PLANS)
  platformUsers.seed(mock.USERS.filter((u) => u.role === 'super_admin'))
  users.seed(mock.USERS.filter((u) => u.companyId))
  employees.seed(
    mock.EMPLOYEES.filter((e) => mock.USERS.some((u) => u.id === e.userId && u.role === 'employee')),
  )
  roles.seed(mock.ROLES)
  subscriptions.seed(mock.SUBSCRIPTIONS)
  companyPlans.seed(mock.COMPANY_PLANS)
  activityLogs.seed(mock.ACTIVITY_LOGS.map((log) => ({ ...log, updatedAt: log.createdAt })))
}
