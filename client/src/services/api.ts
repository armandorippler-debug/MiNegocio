import type { Company, User, Role, Employee, Plan, Subscription } from '../../../shared/types'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('minenegocio-token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers as Record<string, string>,
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const user = localStorage.getItem('minenegocio-user')
  if (user) {
    try {
      const parsed = JSON.parse(user)
      if (parsed.companyId) {
        headers['x-company-id'] = String(parsed.companyId)
      }
    } catch {
      // ignore
    }
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(error.error || `Request failed: ${response.status}`)
  }
  return response.json()
}

export const api = {
  companies: {
    list: () => request<Company[]>('/api/companies'),
    get: (id: string) => request<Company>(`/api/companies/${id}`),
    create: (data: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>) =>
      request<Company>('/api/companies', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Company>) =>
      request<Company>(`/api/companies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    setStatus: (id: string, status: Company['status']) =>
      request<Company>(`/api/companies/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },
  users: {
    list: () => request<User[]>('/api/users'),
    get: (id: string) => request<User>(`/api/users/${id}`),
    create: (data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>) =>
      request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<User>) =>
      request<User>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/users/${id}`, { method: 'DELETE' }),
  },
  roles: {
    list: () => request<Role[]>('/api/roles'),
    get: (id: string) => request<Role>(`/api/roles/${id}`),
    create: (data: Omit<Role, 'id' | 'createdAt' | 'updatedAt'>) =>
      request<Role>('/api/roles', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Role>) =>
      request<Role>(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<{ deleted: boolean }>(`/api/roles/${id}`, { method: 'DELETE' }),
  },
  employees: {
    list: () => request<Employee[]>('/api/employees'),
    get: (id: string) => request<Employee>(`/api/employees/${id}`),
    create: (data: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>) =>
      request<Employee>('/api/employees', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Employee>) =>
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
    create: (data: Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>) =>
      request<Plan>('/api/plans', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Plan>) =>
      request<Plan>(`/api/plans/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  subscriptions: {
    list: () => request<Subscription[]>('/api/subscriptions'),
    get: (id: string) => request<Subscription>(`/api/subscriptions/${id}`),
    update: (id: string, data: Partial<Subscription>) =>
      request<Subscription>(`/api/subscriptions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  permissions: {
    list: () => request<Array<{ key: string; label: string; module: string }>>('/api/permissions'),
  },
}
