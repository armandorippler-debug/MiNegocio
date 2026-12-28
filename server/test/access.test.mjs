import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { DEMO_ACCOUNTS } from '../../shared/mockData.ts'

process.env.NODE_ENV = process.env.TEST_PRODUCTION === '1' ? 'production' : 'test'
const { default: app } = await import('../src/index.ts')
let server
before(async () => {
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
})
after(() => server.close())
async function request(path, token, method = 'GET', body, headers = {}) {
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
      ...headers,
    },
    body: JSON.stringify(body),
  })
  return { status: response.status, data: await response.json().catch(() => null) }
}
function credentials(id) {
  const { email, password } = DEMO_ACCOUNTS.find((a) => a.id === 'demo-' + id)
  return { email, password }
}
async function login(id = 'company-admin-py') {
  const r = await request('auth/login', null, 'POST', credentials(id))
  assert.equal(r.status, 200)
  assert.ok(r.data.token)
  return r.data.token
}
const fake = Buffer.from(JSON.stringify({ role: 'super_admin', permissions: ['companies.view'] })).toString(
  'base64',
)
test('anonymous', async () => assert.equal((await request('users')).status, 401))
test('forged identity', async () => assert.equal((await request('companies', fake)).status, 401))
if (process.env.NODE_ENV === 'production') {
  test('production closed', async () => {
    assert.equal((await request('auth/login', null, 'POST', credentials('super-admin'))).status, 403)
    assert.equal((await request('companies', fake)).status, 401)
  })
} else {
  test('login, session, tampering, logout', async () => {
    const t = await login()
    assert.equal((await request('auth/session', t)).data.role, 'company_admin')
    assert.equal((await request('auth/session', t + 'x')).status, 401)
    assert.equal((await request('auth/logout', t, 'POST')).status, 200)
    assert.equal((await request('auth/session', t)).status, 401)
  })
  test('wrong password and injected role', async () => {
    const c = credentials('buyer-py')
    assert.equal((await request('auth/login', null, 'POST', { ...c, password: 'wrong' })).status, 401)
    assert.equal((await request('auth/login', null, 'POST', { ...c, role: 'super_admin' })).status, 400)
  })
  test('buyer and platform separated from company', async () => {
    for (const id of ['buyer-py', 'super-admin']) {
      const t = await login(id)
      for (const path of ['users', 'employees', 'products', 'roles', 'permissions'])
        assert.equal((await request(path, t)).status, 403)
      assert.equal((await request('companies', t)).status, id === 'buyer-py' ? 403 : 200)
    }
  })
  test('employee operations', async () => {
    const manager = await login('manager-py'),
      seller = await login('seller-py')
    const r = await request('categories', manager, 'POST', { name: 'Test', slug: 'test' })
    assert.equal(r.status, 201)
    const p = 'categories/' + r.data.id
    assert.equal((await request(p, seller, 'PUT', { name: 'No' })).status, 403)
    assert.deepEqual((await request(p, manager)).data, r.data)
    assert.equal((await request(p, manager, 'PUT', { name: 'Yes' })).status, 200)
    assert.equal((await request('users', seller)).status, 403)
  })
  test('protected fields and delegation', async () => {
    const t = await login(),
      p = 'users/demo-manager-py'
    const before = await request(p, t)
    assert.equal(before.status, 200)
    for (const patch of [
      { companyId: 'company-br-1' },
      { id: 'other' },
      { permissions: ['companies.create'] },
      { role: 'super_admin' },
    ]) {
      assert.equal((await request(p, t, 'PUT', patch)).status, 400)
      assert.deepEqual(await request(p, t), before)
    }
    const roles = await request('roles', t)
    assert.equal(
      (await request('roles', t, 'POST', { name: 'Bad', permissions: ['companies.create'] })).status,
      403,
    )
    assert.deepEqual(await request('roles', t), roles)
  })
  for (const resource of [
    'users',
    'roles',
    'employees',
    'companies',
    'customers',
    'products',
    'categories',
    'orders',
    'quotes',
  ]) {
    test('tenant isolation ' + resource, async () => {
      const a = await login(),
        b = await login('company-admin-br')
      const payload = {
        customers: { name: 'Client' },
        products: { name: 'Item' },
        categories: { name: 'Group', slug: 'group' },
      }
      if (['orders', 'quotes'].includes(resource)) {
        const customer = await request('customers', b, 'POST', { name: 'Test' })
        payload[resource] = { customerId: customer.data.id }
      }
      const item = payload[resource]
        ? (await request(resource, b, 'POST', payload[resource])).data
        : (await request(resource, b)).data[0]
      assert.ok(item.id)
      const p = resource + '/' + item.id
      const original = await request(p, b)
      assert.equal(original.status, 200)
      assert.equal(
        (await request(resource, a)).data.some((x) => x.id === item.id),
        false,
      )
      for (const method of ['GET', 'PUT', 'DELETE']) {
        assert.equal(
          (await request(p, a, method, method === 'PUT' ? { name: 'Changed' } : undefined)).status,
          404,
        )
        assert.deepEqual(await request(p, b), original)
      }
      assert.equal(
        (await request(resource, a, 'GET', undefined, { 'x-company-id': 'company-br-1' })).status,
        403,
      )
    })
  }
  test('role assignment, delegation limit and immediate revocation', async () => {
    const a = await login(),
      seller = await login('seller-py')
    const emp = (await request('employees', a)).data.find((e) => e.userId === 'demo-seller-py')
    const path = 'employees/' + emp.id
    for (const roleIds of [['role-manager-br'], ['missing']]) {
      assert.equal((await request(path, a, 'PUT', { roleIds })).status, 403)
      assert.deepEqual((await request(path, a)).data, emp)
    }
    const role = await request('roles', a, 'POST', { name: 'Test', permissions: ['categories.view'] })
    assert.equal(role.status, 201)
    const p = 'roles/' + role.data.id
    assert.equal((await request(p, a, 'PUT', { permissions: ['subscription.manage'] })).status, 403)
    assert.deepEqual((await request(p, a)).data, role.data)
    assert.equal((await request('categories', seller)).status, 403)
    assert.equal((await request(path, a, 'PUT', { roleIds: [...emp.roleIds, role.data.id] })).status, 200)
    assert.equal((await request('categories', seller)).status, 200)
    assert.equal((await request(p, a, 'PUT', { permissions: [] })).status, 200)
    assert.equal((await request('categories', seller)).status, 403)
    assert.equal((await request(path, a, 'PUT', { roleIds: emp.roleIds })).status, 200)
    assert.equal((await request(p, a, 'DELETE')).status, 200)
    for (const status of ['inactive', 'active']) {
      assert.equal((await request(path + '/status', a, 'PATCH', { status })).status, 200)
      assert.equal((await request('auth/session', seller)).status, 401)
      if (status === 'inactive')
        assert.equal((await request('auth/login', null, 'POST', credentials('seller-py'))).status, 401)
    }
  })
  test('platform status, settings and isolation of sessions', async () => {
    const a = await login(),
      b = await login('company-admin-br'),
      root = await login('super-admin')
    const p = 'companies/company-py-1'
    const original = await request(p, a)
    assert.equal((await request(p, a, 'PUT', { status: 'suspended' })).status, 400)
    assert.equal((await request(p + '/status', a, 'PATCH', { status: 'suspended' })).status, 403)
    assert.deepEqual(await request(p, a), original)
    for (const status of ['suspended', 'active']) {
      assert.equal((await request(p + '/status', root, 'PATCH', { status })).status, 200)
      assert.equal((await request('auth/session', a)).status, 401)
      assert.equal((await request('auth/session', b)).status, 200)
    }
    await login()
  })
  test('tenant creation, references and protected product fields', async () => {
    const a = await login(),
      b = await login('company-admin-br'),
      seller = await login('seller-py')
    const original = await request('products', a)
    const foreign = await request('categories', b, 'POST', { name: 'BR', slug: 'br' })
    for (const [props, code] of [
      [{ companyId: 'company-br-1' }, 400],
      [{ id: 'item' }, 400],
      [{ categoryId: foreign.data.id }, 403],
      [{ stock: 4 }, 400],
    ]) {
      assert.equal((await request('products', a, 'POST', { name: 'Test', ...props })).status, code)
      assert.deepEqual(await request('products', a), original)
    }
    const item = await request('products', a, 'POST', { name: 'Test', costPrice: 10 })
    assert.equal(item.status, 201)
    assert.equal(item.data.companyId, 'company-py-1')
    const path = 'products/' + item.data.id
    assert.equal('costPrice' in (await request(path, seller)).data, false)
    assert.equal((await request(path, seller, 'DELETE')).status, 403)
    assert.deepEqual((await request(path, a)).data, item.data)
    assert.equal((await request(path, a, 'DELETE')).status, 200)
    assert.equal((await request(path, a)).status, 404)
  })
  test('local origin only', async () => {
    const result = await request('auth/login', null, 'POST', credentials('super-admin'), {
      Origin: 'https://example.invalid',
    })
    assert.equal(result.status, 403)
  })

  test('company creation restricted to platform and allowed fields', async () => {
    const root = await login('super-admin'),
      a = await login()
    const data = {
      name: 'Demo',
      legalName: 'Demo',
      email: 'demo@example.invalid',
      phone: '1',
      whatsapp: '1',
      address: 'Test',
      country: 'BR',
      taxId: '01',
      slug: 'demo',
      plan: 'plan-starter',
    }
    const original = await request('companies', root)
    assert.equal((await request('companies', a, 'POST', data)).status, 403)
    assert.equal((await request('companies', root, 'POST', { ...data, adminUserId: 'bad' })).status, 400)
    assert.deepEqual(await request('companies', root), original)
    const created = await request('companies', root, 'POST', data)
    assert.equal(created.status, 201)
    assert.equal(created.data.currency, 'BRL')
    assert.equal((await request('companies/' + created.data.id, a)).status, 404)
  })
  test('settings and subscription visibility', async () => {
    const t = await login('manager-py')
    const r = await request('companies/company-py-1', t)
    assert.equal(r.status, 200)
    assert.equal('plan' in r.data, false)
    assert.equal((await request('subscriptions', t)).status, 403)
    assert.equal((await request('companies/company-br-1', t)).status, 404)
  })
  test('same company commercial visibility', async () => {
    const a = await login(),
      seller = await login('seller-py')
    const customer = await request('customers', a, 'POST', { name: 'Client' })
    const quote = await request('quotes', a, 'POST', { customerId: customer.data.id })
    assert.equal(quote.status, 201)
    const p = 'quotes/' + quote.data.id
    assert.equal((await request(p, seller)).status, 404)
    assert.equal((await request(p, seller, 'PUT', { customerId: customer.data.id })).status, 404)
    assert.deepEqual((await request(p, a)).data, quote.data)
  })

  test('session expires exactly one hour after issuance without sliding renewal', async (t) => {
    const start = Date.now()
    t.mock.timers.enable({ apis: ['Date'], now: start })
    const token = await login()
    t.mock.timers.tick(3599999)
    assert.equal((await request('auth/session', token)).status, 200)
    t.mock.timers.tick(1)
    assert.equal((await request('auth/session', token)).status, 401)
    assert.equal((await request('users', token)).status, 401)
  })

  test('logout revokes only the selected concurrent session', async () => {
    const [a, b] = await Promise.all([login(), login()])
    assert.notEqual(a, b)
    assert.equal((await request('auth/logout', a, 'POST')).status, 200)
    assert.equal((await request('users', a)).status, 401)
    assert.equal((await request('users', b)).status, 200)
  })

  for (const [owner, other] of [
    ['py', 'br'],
    ['br', 'py'],
  ]) {
    test('employee status and subscription isolation for ' + owner, async () => {
      const a = await login('company-admin-' + owner)
      const b = await login('company-admin-' + other)
      const manager = await login('manager-' + owner)
      const member = (await request('employees', a)).data.find((e) => e.userId === 'demo-manager-' + owner)
      assert.equal(member.status, 'active')
      const p = 'employees/' + member.id
      assert.equal((await request(p + '/status', b, 'PATCH', { status: 'inactive' })).status, 404)
      assert.deepEqual((await request(p, a)).data, member)
      assert.equal((await request('auth/session', manager)).status, 200)
      const rows = await request('subscriptions', a)
      assert.equal(rows.status, 200)
      assert.ok(rows.data.length)
      for (const row of rows.data) {
        assert.equal(row.companyId, member.companyId)
        const path = 'subscriptions/' + row.id
        assert.equal((await request(path, b)).status, 404)
        assert.equal((await request(path, b, 'PUT', { planId: 'plan-starter' })).status, 403)
        assert.deepEqual((await request(path, a)).data, row)
      }
    })
  }
}
