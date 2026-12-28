import type { Company, User, Role, Employee, Plan, Subscription } from '../../../shared/types'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:4000'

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
  companies: {
    list: () => request<Company[]>('/api/companies'),
    get: (id: string) => request<Company>(`/api/companies/${id}`),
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
      >,
    ) => request<Company>('/api/companies', { method: 'POST', body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<Pick<Company, 'name' | 'legalName' | 'phone' | 'whatsapp' | 'address' | 'email'>>,
    ) => request<Company>(`/api/companies/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    setStatus: (id: string, status: Company['status']) =>
      request<Company>(`/api/companies/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },
  users: {
    list: () => request<User[]>('/api/users'),
    get: (id: string) => request<User>(`/api/users/${id}`),
    create: (data: Pick<User, 'name' | 'email' | 'phone' | 'language'>) =>
      request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<User, 'name' | 'phone' | 'language'>>) =>
      request<User>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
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
}
