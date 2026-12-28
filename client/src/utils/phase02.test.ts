import { describe, it, expect } from 'vitest'
import { DEMO_ACCOUNTS, ALL_PERMISSIONS, COMPANIES, USERS, ROLES, EMPLOYEES } from '../../../shared/mockData'

describe('Phase 02 demo accounts', () => {
  it('has super admin account', () => {
    const superAdmin = DEMO_ACCOUNTS.find((a) => a.role === 'super_admin')
    expect(superAdmin).toBeDefined()
    expect(superAdmin?.companyId).toBeNull()
  })

  it('has company admin accounts for PY and BR', () => {
    const pyAdmin = DEMO_ACCOUNTS.find((a) => a.companyId === 'company-py-1' && a.role === 'company_admin')
    const brAdmin = DEMO_ACCOUNTS.find((a) => a.companyId === 'company-br-1' && a.role === 'company_admin')
    expect(pyAdmin).toBeDefined()
    expect(brAdmin).toBeDefined()
  })

  it('has employee accounts for all roles', () => {
    const roleNames = ['Gerente', 'Vendedor', 'Caixa', 'Estoquista', 'Financeiro']
    roleNames.forEach((roleName) => {
      const account = DEMO_ACCOUNTS.find((a) => a.name.includes(roleName))
      expect(account).toBeDefined()
    })
  })

  it('has buyer accounts', () => {
    const buyers = DEMO_ACCOUNTS.filter((a) => a.role === 'buyer')
    expect(buyers.length).toBeGreaterThanOrEqual(2)
  })
})

describe('Phase 02 companies isolation', () => {
  it('has two independent companies', () => {
    expect(COMPANIES.length).toBe(2)
    const py = COMPANIES.find((c) => c.country === 'PY')
    const br = COMPANIES.find((c) => c.country === 'BR')
    expect(py).toBeDefined()
    expect(br).toBeDefined()
    expect(py?.id).not.toBe(br?.id)
  })

  it('PY company has correct regional settings', () => {
    const py = COMPANIES.find((c) => c.country === 'PY')
    expect(py?.language).toBe('es')
    expect(py?.currency).toBe('PYG')
    expect(py?.timezone).toBe('America/Asuncion')
    expect(py?.regionalSettings.taxId).toBe('RUC')
  })

  it('BR company has correct regional settings', () => {
    const br = COMPANIES.find((c) => c.country === 'BR')
    expect(br?.language).toBe('pt-BR')
    expect(br?.currency).toBe('BRL')
    expect(br?.timezone).toBe('America/Sao_Paulo')
    expect(br?.regionalSettings.taxId).toBe('CPF/CNPJ')
  })
})

describe('Phase 02 RBAC permissions', () => {
  it('all permissions have labels and modules', () => {
    Object.entries(ALL_PERMISSIONS).forEach(([key, value]) => {
      expect(value.label).toBeDefined()
      expect(value.module).toBeDefined()
      expect(key).toMatch(/\w+\.\w+/)
    })
  })

  it('super admin has platform-level permissions', () => {
    const superAdmin = USERS.find((u) => u.role === 'super_admin')
    expect(superAdmin).toBeDefined()
    const platformPerms = [
      'companies.view', 'companies.create', 'companies.edit',
      'users.view', 'users.create', 'users.edit', 'users.deactivate',
      'roles.view', 'roles.create', 'roles.edit', 'roles.delete',
      'permissions.view', 'permissions.configure',
      'subscription.view', 'subscription.manage',
    ]
    platformPerms.forEach((perm) => {
      expect(superAdmin?.permissions).toContain(perm)
    })
  })

  it('buyer has no permissions', () => {
    const buyers = USERS.filter((u) => u.role === 'buyer')
    buyers.forEach((buyer) => {
      expect(buyer.permissions).toEqual([])
    })
  })
})

describe('Phase 02 employees and roles', () => {
  it('employees are associated with companies', () => {
    EMPLOYEES.forEach((employee) => {
      const company = COMPANIES.find((c) => c.id === employee.companyId)
      expect(company).toBeDefined()
    })
  })

  it('roles are associated with companies', () => {
    ROLES.forEach((role) => {
      const company = COMPANIES.find((c) => c.id === role.companyId)
      expect(company).toBeDefined()
    })
  })

  it('system roles have permissions', () => {
    ROLES.filter((r) => r.isSystem).forEach((role) => {
      expect(role.permissions.length).toBeGreaterThan(0)
    })
  })
})
