import type { Company, User, Product, Category, Customer, Order, Quote, Plan, ActivityLog, Role, Employee, CompanyPlan, Subscription } from '../../../shared/types'

export interface Repository<T, Id = string> {
  findById(id: Id): Promise<T | null>
  findAll(filter?: Record<string, unknown>): Promise<T[]>
  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>
  update(id: Id, data: Partial<T>): Promise<T | null>
  delete(id: Id): Promise<boolean>
}

export class MockRepository<T extends { id: string }> implements Repository<T> {
  private items: Map<string, T> = new Map()

  async findById(id: string): Promise<T | null> {
    return this.items.get(id) ?? null
  }

  async findAll(filter?: Record<string, unknown>): Promise<T[]> {
    let items = Array.from(this.items.values())
    if (filter) {
      items = items.filter((item) => {
        return Object.entries(filter).every(([key, value]) => {
          return (item as Record<string, unknown>)[key] === value
        })
      })
    }
    return items
  }

  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    const item = { ...data, id, createdAt: now, updatedAt: now } as unknown as T
    this.items.set(id, item)
    return item
  }

  async update(id: string, data: Partial<T>): Promise<T | null> {
    const existing = this.items.get(id)
    if (!existing) return null
    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() }
    this.items.set(id, updated)
    return updated
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id)
  }

  async seed(items: T[]): Promise<void> {
    for (const item of items) {
      this.items.set(item.id, item)
    }
  }

  async clear(): Promise<void> {
    this.items.clear()
  }
}

export const companiesRepo = new MockRepository<Company>()
export const usersRepo = new MockRepository<User>()
export const productsRepo = new MockRepository<Product>()
export const categoriesRepo = new MockRepository<Category>()
export const customersRepo = new MockRepository<Customer>()
export const ordersRepo = new MockRepository<Order>()
export const quotesRepo = new MockRepository<Quote>()
export const plansRepo = new MockRepository<Plan>()
export const activityLogsRepo = new MockRepository<ActivityLog>()
export const rolesRepo = new MockRepository<Role>()
export const employeesRepo = new MockRepository<Employee>()
export const companyPlansRepo = new MockRepository<CompanyPlan>()
export const subscriptionsRepo = new MockRepository<Subscription>()