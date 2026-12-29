import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { DEMO_ACCOUNTS } from '../../shared/mockData.ts'
import {
  assertSafePublicUrl,
  extractCandidateUrlsFromHtml,
} from '../src/services/mediaExtractor.ts'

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

  test('plans, subscription sync, limits and modules control', async () => {
    const s = await login('super-admin')
    const a = await login('company-admin-br')
    assert.equal(
      (await request('companies/company-br-1/modules', a, 'PATCH', { modules: ['dashboard'] })).status,
      403,
    )
    const limitedPlan = await request('plans', s, 'POST', {
      name: 'Compact',
      price: 1000,
      currency: 'BRL',
      active: true,
      features: ['Compact'],
      limits: {
        storage: 100,
        products: 0,
        sellers: 1,
        users: 1,
        modules: ['dashboard', 'products'],
        additionalResources: [],
      },
    })
    assert.equal(limitedPlan.status, 201)
    const subs = await request('subscriptions', a)
    const subId = subs.data[0].id
    const updatedSub = await request('subscriptions/' + subId, s, 'PUT', { planId: limitedPlan.data.id })
    assert.equal(updatedSub.status, 200)
    assert.equal(updatedSub.data.planId, limitedPlan.data.id)
    assert.equal((await request('products', a, 'POST', { name: 'Blocked Limit' })).status, 403)
    assert.equal(
      (await request('users', a, 'POST', { name: 'Blocked User', email: 'blocked@br.test' })).status,
      403,
    )
    assert.equal((await request('subscriptions/' + subId, s, 'PUT', { planId: 'plan-starter' })).status, 200)
    assert.equal(
      (await request('companies/company-br-1/modules', s, 'PATCH', { modules: ['dashboard'] })).status,
      200,
    )
    assert.equal((await request('products', a, 'POST', { name: 'Blocked Module' })).status, 403)
    assert.equal(
      (
        await request('companies/company-br-1/modules', s, 'PATCH', {
          modules: ['dashboard', 'products'],
        })
      ).status,
      200,
    )
    assert.equal((await request('products', a, 'POST', { name: 'Allowed Again' })).status, 201)
  })

  test('company domains validation, uniqueness and platform restriction', async () => {
    const s = await login('super-admin')
    const a = await login('company-admin-br')
    assert.equal(
      (
        await request('companies/company-br-1/domain', a, 'PATCH', {
          subdomain: 'techstore',
          domain: 'loja.techstore.com.br',
        })
      ).status,
      403,
    )
    assert.equal(
      (
        await request('companies/company-br-1/domain', s, 'PATCH', {
          subdomain: 'INVALIDO!',
          domain: null,
        })
      ).status,
      400,
    )
    assert.equal(
      (
        await request('companies/company-br-1/domain', s, 'PATCH', {
          subdomain: 'bellezapara',
          domain: null,
        })
      ).status,
      409,
    )
    const updated = await request('companies/company-br-1/domain', s, 'PATCH', {
      subdomain: 'techstore-br',
      domain: 'Loja.TechStore.com.br',
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.data.subdomain, 'techstore-br')
    assert.equal(updated.data.domain, 'loja.techstore.com.br')
    assert.equal(updated.data.settings.domain, 'loja.techstore.com.br')
    assert.equal(
      (
        await request('companies/company-py-1/domain', s, 'PATCH', {
          subdomain: 'bellezapara',
          domain: 'loja.techstore.com.br',
        })
      ).status,
      409,
    )
    const cleared = await request('companies/company-br-1/domain', s, 'PATCH', {
      subdomain: 'techstore',
      domain: null,
    })
    assert.equal(cleared.status, 200)
    assert.equal(cleared.data.domain, null)
    assert.equal(cleared.data.settings.domain, null)
  })

  test('audit log recording and tenant isolation', async () => {
    const s = await login('super-admin')
    const py = await login('company-admin-py')
    const br = await login('company-admin-br')
    const buyer = await login('buyer-py')
    const seller = await login('seller-py')
    assert.equal((await request('audit', buyer)).status, 403)
    assert.equal((await request('audit', seller)).status, 403)
    const pyLogs = await request('audit', py)
    assert.equal(pyLogs.status, 200)
    assert.ok(pyLogs.data.length > 0)
    assert.ok(pyLogs.data.every((l) => l.companyId === 'company-py-1'))
    const brLogs = await request('audit', br)
    assert.equal(brLogs.status, 200)
    assert.ok(brLogs.data.every((l) => l.companyId === 'company-br-1'))
    const allLogs = await request('audit', s)
    assert.equal(allLogs.status, 200)
    assert.ok(allLogs.data.some((l) => l.action === 'company.domain_updated' && l.userId === 'demo-super-admin'))
  })

  test('public storefront, server-side checkout total and white label isolation', async () => {
    const py = await login('company-admin-py')
    const br = await login('company-admin-br')
    const store = await request('storefront/bellezapara')
    assert.equal(store.status, 200)
    assert.equal(store.data.store.slug, 'bellezapara')
    assert.ok(store.data.products.length >= 3)
    assert.ok(store.data.products.every((p) => !('costPrice' in p)))

    const order = await request('storefront/bellezapara/orders', undefined, 'POST', {
      customerName: 'Cliente Loja',
      customerPhone: '+595981111222',
      items: [{ productId: 'prod-py-1', variantId: 'var-py-1a', quantity: 2 }],
    })
    assert.equal(order.status, 201)
    assert.equal(order.data.channel, 'virtual_store')
    assert.equal(order.data.total, 350000)
    assert.equal((await request('orders/' + order.data.id, py)).status, 200)
    assert.equal((await request('orders/' + order.data.id, br)).status, 404)

    assert.equal(
      (
        await request('companies/company-py-1/storefront', br, 'PATCH', {
          primaryColor: '#111111',
          secondaryColor: '#222222',
          homepageSections: ['hero'],
        })
      ).status,
      404,
    )
    const theme = await request('companies/company-py-1/storefront', py, 'PATCH', {
      primaryColor: '#008676',
      secondaryColor: '#00594e',
      homepageSections: ['hero', 'featured'],
    })
    assert.equal(theme.status, 200)
    assert.equal(theme.data.settings.primaryColor, '#008676')
  })

  test('buyer portal orders, profile and role restriction', async () => {
    const buyer = await login('buyer-py')
    const seller = await login('seller-py')
    assert.equal((await request('buyer/store', seller)).status, 403)
    const store = await request('buyer/store', buyer)
    assert.equal(store.status, 200)
    assert.equal(store.data.slug, 'bellezapara')

    const checkout = await request('storefront/bellezapara/orders', undefined, 'POST', {
      customerName: 'Comprador Demo',
      customerPhone: '+595981000000',
      customerEmail: 'comprador@bellezapara.com.py',
      items: [{ productId: 'prod-py-2', quantity: 1 }],
    })
    assert.equal(checkout.status, 201)
    const myOrders = await request('buyer/orders', buyer)
    assert.equal(myOrders.status, 200)
    assert.ok(myOrders.data.some((o) => o.id === checkout.data.id))

    const profile = await request('buyer/profile', buyer, 'PUT', {
      name: 'Comprador Atualizado',
      phone: '+595981999999',
      language: 'pt-BR',
    })
    assert.equal(profile.status, 200)
    assert.equal(profile.data.name, 'Comprador Atualizado')
  })

  test('reports summary and structured product import with module and limit enforcement', async () => {
    const py = await login('company-admin-py')
    const br = await login('company-admin-br')
    const seller = await login('seller-py')

    assert.equal((await request('reports/summary', seller)).status, 403)
    const summary = await request('reports/summary', py)
    assert.equal(summary.status, 200)
    assert.equal(summary.data.currency, 'PYG')
    assert.ok(summary.data.productsCount >= 3)

    // BR uses starter plan without 'import' module
    assert.equal(
      (
        await request('import/products', br, 'POST', {
          items: [{ name: 'Item BR', sku: 'BR-IMP-1', salePrice: 1000, stock: 5 }],
        })
      ).status,
      403,
    )

    // PY has 'import' module
    const imported = await request('import/products', py, 'POST', {
      items: [
        {
          name: 'Produto Importado',
          brand: 'Marca X',
          sku: 'IMP-001',
          salePrice: 50000,
          stock: 10,
          images: ['https://cdn.example.com/1.jpg', 'https://cdn.example.com/2.jpg'],
        },
        { name: 'Duplicado', sku: 'LUM-VC-30', salePrice: 1000, stock: 1 },
      ],
    })
    assert.equal(imported.status, 201)
    assert.equal(imported.data.imported, 1)
    assert.equal(imported.data.skipped, 1)
    const prods = await request('products', py)
    assert.equal(prods.data.find((p) => p.sku === 'IMP-001').images.length, 2)
  })

  test('hierarchical category import, duplicate prevention, safe delete and product subcategory link', async () => {
    const py = await login('company-admin-py')
    const catImp = await request('import/categories', py, 'POST', {
      items: [
        { tempId: '1', parentTempId: null, namePt: 'Ferramentas', nameEs: 'Herramientas', level: 1 },
        { tempId: '2', parentTempId: '1', namePt: 'Furadeiras', nameEs: 'Taladros', level: 2 },
        { tempId: '3', parentTempId: '999', namePt: 'Orfao', nameEs: 'Huérfano', level: 2 },
      ],
    })
    assert.equal(catImp.status, 201)
    assert.equal(catImp.data.imported, 2)
    assert.equal(catImp.data.rejectedCount, 1)
    const mainCat = catImp.data.created.find((c) => !c.parentId)
    const subCat = catImp.data.created.find((c) => c.parentId === mainCat.id)
    assert.ok(mainCat && subCat)

    // Re-importing same categories detects existing and skips duplicates
    const dupImp = await request('import/categories', py, 'POST', {
      items: [
        { tempId: '1', parentTempId: null, namePt: 'Ferramentas', nameEs: 'Herramientas', level: 1 },
        { tempId: '2', parentTempId: '1', namePt: 'Furadeiras', nameEs: 'Taladros', level: 2 },
      ],
    })
    assert.equal(dupImp.status, 201)
    assert.equal(dupImp.data.imported, 0)
    assert.equal(dupImp.data.existingCount, 2)

    // Cannot delete main category with child subcategory
    assert.equal((await request(`categories/${mainCat.id}`, py, 'DELETE')).status, 403)

    // Link product to category + subcategory
    const createdProd = await request('products', py, 'POST', {
      name: 'Taladro Pro',
      brand: 'DeWalt',
      sku: 'DW-CAT-1',
      categoryId: mainCat.id,
      subcategoryId: subCat.id,
      salePrice: 500000,
    })
    assert.equal(createdProd.status, 201)
    assert.equal(createdProd.data.subcategoryId, subCat.id)

    // Cannot delete subcategory linked to a product
    assert.equal((await request(`categories/${subCat.id}`, py, 'DELETE')).status, 403)

    // Product import validates category/subcategory ownership and leaves invalid ones pending
    const br = await login('company-admin-br')
    const brCats = await request('categories', br)
    const foreignCatId = brCats.data[0]?.id ?? 'foreign-cat'
    const prodCatImp = await request('import/products', py, 'POST', {
      items: [
        {
          name: 'Produto Classificado',
          sku: 'IMP-CAT-1',
          categoryId: mainCat.id,
          subcategoryId: subCat.id,
          salePrice: 120000,
          stock: 3,
        },
        {
          name: 'Produto Categoria Estrangeira',
          sku: 'IMP-CAT-2',
          categoryId: foreignCatId,
          subcategoryId: subCat.id,
          salePrice: 90000,
          stock: 2,
        },
      ],
    })
    assert.equal(prodCatImp.status, 201)
    assert.equal(prodCatImp.data.imported, 2)
    const afterProds = await request('products', py)
    const p1 = afterProds.data.find((p) => p.sku === 'IMP-CAT-1')
    const p2 = afterProds.data.find((p) => p.sku === 'IMP-CAT-2')
    assert.equal(p1.categoryId, mainCat.id)
    assert.equal(p1.subcategoryId, subCat.id)
    assert.equal(p2.categoryId, '')
    assert.equal(p2.subcategoryId, null)
  })

  test('media extractor SSRF protection, HTML extraction, upload and imageless product import', async () => {
    for (const unsafe of [
      'http://127.0.0.1/test.jpg',
      'http://10.0.0.5/test.jpg',
      'http://192.168.1.10/test.jpg',
      'http://localhost:4000/test.jpg',
      'file:///etc/passwd',
      'https://user:pass@example.com/img.jpg',
    ]) {
      await assert.rejects(() => assertSafePublicUrl(unsafe))
    }

    const html = `
      <html><head>
        <meta property="og:image" content="https://cdn.example.com/og-main.jpg" />
        <script type="application/ld+json">{"@type":"Product","image":["https://cdn.example.com/ld-1.webp"]}</script>
      </head><body>
        <img src="/assets/logo.png" />
        <img data-src="https://cdn.example.com/gallery-2.png" />
      </body></html>
    `
    const candidates = extractCandidateUrlsFromHtml(html, 'https://shop.example.com/item/1')
    assert.ok(candidates.some((c) => c.url === 'https://cdn.example.com/ld-1.webp'))
    assert.ok(candidates.some((c) => c.url === 'https://cdn.example.com/og-main.jpg'))
    assert.ok(candidates.some((c) => c.url === 'https://cdn.example.com/gallery-2.png'))
    assert.ok(!candidates.some((c) => c.url.includes('logo.png')))

    const py = await login('company-admin-py')

    // Invalid upload bytes rejected
    assert.equal(
      (
        await request('import/upload-image', py, 'POST', {
          dataUrl: 'data:image/png;base64,aGVsbG8=',
        })
      ).status,
      400,
    )

    // Valid 1x1 PNG upload succeeds
    const validPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const uploaded = await request('import/upload-image', py, 'POST', { dataUrl: validPng })
    assert.equal(uploaded.status, 201)
    assert.ok(uploaded.data.url.includes('/uploads/'))

    // SSRF resolve-images returns empty safely without throwing
    const ssrfRes = await request('import/resolve-images', py, 'POST', {
      productUrl: 'http://127.0.0.1:4000/health',
      imageUrls: ['http://192.168.0.1/secret.jpg'],
    })
    assert.equal(ssrfRes.status, 200)
    assert.equal(ssrfRes.data.images.length, 0)

    // Product without images but with productUrl imports cleanly
    const noImgImp = await request('import/products', py, 'POST', {
      items: [
        {
          name: 'Produto Sem Foto',
          sku: 'NO-IMG-1',
          productUrl: 'https://shop.example.com/item/1',
          salePrice: 75000,
          stock: 4,
          images: [],
        },
      ],
    })
    assert.equal(noImgImp.status, 201)
    assert.equal(noImgImp.data.imported, 1)
    const allProds = await request('products', py)
    const saved = allProds.data.find((p) => p.sku === 'NO-IMG-1')
    assert.equal(saved.productUrl, 'https://shop.example.com/item/1')
    assert.equal(saved.images.length, 0)
  })

  await test('finance order payments, credit invoice flow, module toggle and tenant isolation', async () => {
    const py = await login('company-admin-py')
    const br = await login('company-admin-br')
    const platform = await login('super-admin')

    // List finance orders for PY
    const finRes = await request('finance/orders', py)
    assert.equal(finRes.status, 200)
    assert.ok(finRes.data.summary)
    const unpaidOrder = finRes.data.orders.find((o) => o.paymentStatus === 'unpaid' && o.total > 100)
    assert.ok(unpaidOrder)

    // Invoice as credit with dueDate, then mark delivered before payment
    const dueIso = new Date(Date.now() + 7 * 86400_000).toISOString()
    const invRes = await request(`orders/${unpaidOrder.id}/invoice`, py, 'POST', {
      paymentCondition: 'credit',
      dueDate: dueIso,
    })
    assert.equal(invRes.status, 200)
    assert.equal(invRes.data.paymentCondition, 'credit')
    assert.equal(invRes.data.dueDate, dueIso)

    const delivRes = await request(`orders/${unpaidOrder.id}/status`, py, 'PATCH', {
      status: 'delivered',
    })
    assert.equal(delivRes.status, 200)
    assert.equal(delivRes.data.status, 'delivered')

    // Record partial payment
    const half = Math.floor(unpaidOrder.total / 2)
    const partRes = await request(`finance/orders/${unpaidOrder.id}/payments`, py, 'POST', {
      amount: half,
      method: 'transfer',
      note: 'Abono inicial',
    })
    assert.equal(partRes.status, 200)
    assert.equal(partRes.data.paymentStatus, 'partial')
    assert.equal(partRes.data.paidAmount, half)
    assert.equal(partRes.data.status, 'delivered')

    // Reject overpayment
    const overRes = await request(`finance/orders/${unpaidOrder.id}/payments`, py, 'POST', {
      amount: unpaidOrder.total,
      method: 'cash',
    })
    assert.equal(overRes.status, 400)

    // Pay remaining amount -> becomes paid while preserving delivered
    const rest = unpaidOrder.total - half
    const fullRes = await request(`finance/orders/${unpaidOrder.id}/payments`, py, 'POST', {
      amount: rest,
      method: 'cash',
    })
    assert.equal(fullRes.status, 200)
    assert.equal(fullRes.data.paymentStatus, 'paid')
    assert.equal(fullRes.data.paidAmount, unpaidOrder.total)
    assert.equal(fullRes.data.status, 'delivered')

    // Tenant isolation: BR cannot access PY order in finance
    const crossRes = await request(`finance/orders/${unpaidOrder.id}/payments`, br, 'POST', {
      amount: 100,
      method: 'cash',
    })
    assert.ok(crossRes.status === 403 || crossRes.status === 404)

    // Disabling finance module blocks /api/finance/* with 403
    const pyComp = await request(`companies/${unpaidOrder.companyId}`, platform)
    const originalModules = pyComp.data.limits.modules
    const disableMod = await request(`companies/${unpaidOrder.companyId}/modules`, platform, 'PATCH', {
      modules: originalModules.filter((m) => m !== 'finance'),
    })
    assert.equal(disableMod.status, 200)
    const blockedFin = await request('finance/orders', py)
    assert.equal(blockedFin.status, 403)

    // Restore modules
    const restoreMod = await request(`companies/${unpaidOrder.companyId}/modules`, platform, 'PATCH', {
      modules: originalModules,
    })
    assert.equal(restoreMod.status, 200)
    const restoredFin = await request('finance/orders', py)
    assert.equal(restoredFin.status, 200)

    // Revert payments -> returns to unpaid while keeping delivered
    const revRes = await request(`finance/orders/${unpaidOrder.id}/revert`, py, 'POST')
    assert.equal(revRes.status, 200)
    assert.equal(revRes.data.paymentStatus, 'unpaid')
    assert.equal(revRes.data.paidAmount, 0)
    assert.equal(revRes.data.status, 'delivered')

    // Schedule 2 installments and collect them one by one
    const schedRes = await request(`finance/orders/${unpaidOrder.id}/installments`, py, 'POST', {
      count: 2,
      firstDueDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
      intervalDays: 30,
    })
    assert.equal(schedRes.status, 200)
    assert.equal(schedRes.data.paymentCondition, 'credit')
    assert.equal(schedRes.data.installments.length, 2)

    const inst1 = schedRes.data.installments[0]
    const inst2 = schedRes.data.installments[1]
    assert.equal(inst1.amount + inst2.amount, unpaidOrder.total)

    const payInst1 = await request(`finance/orders/${unpaidOrder.id}/installments/${inst1.id}/pay`, py, 'POST', {
      method: 'pix',
    })
    assert.equal(payInst1.status, 200)
    assert.equal(payInst1.data.paymentStatus, 'partial')
    assert.equal(payInst1.data.installments[0].status, 'paid')
    assert.equal(payInst1.data.installments[1].status, 'pending')

    const payInst2 = await request(`finance/orders/${unpaidOrder.id}/installments/${inst2.id}/pay`, py, 'POST', {
      method: 'cash',
    })
    assert.equal(payInst2.status, 200)
    assert.equal(payInst2.data.paymentStatus, 'paid')
    assert.equal(payInst2.data.paidAmount, unpaidOrder.total)

    // Invoiced order cannot be cancelled directly via status endpoint (SIFEN rule)
    const directCancel = await request(`orders/${unpaidOrder.id}/status`, py, 'PATCH', {
      status: 'cancelled',
    })
    assert.equal(directCancel.status, 400)

    // Within 48h: invoice/cancel cancels invoice directly (cancel event) without cancelling order delivery
    const invCancel = await request(`orders/${unpaidOrder.id}/invoice/cancel`, py, 'POST', {
      reason: 'Error en datos de facturacion',
      mode: 'auto',
    })
    assert.equal(invCancel.status, 200)
    assert.equal(invCancel.data.invoiceStatus, 'cancelled')
    assert.equal(invCancel.data.status, 'delivered')

    // Reissue invoice -> generates a brand new correlative invoice number (never reuses cancelled number)
    const reissue = await request(`orders/${unpaidOrder.id}/invoice`, py, 'POST', {
      paymentCondition: 'cash',
    })
    assert.equal(reissue.status, 200)
    assert.equal(reissue.data.invoiceStatus, 'active')
    assert.notEqual(reissue.data.invoiceNumber, invCancel.data.invoiceNumber)
    assert.equal(reissue.data.invoiceHistory.length, 1)
    assert.equal(reissue.data.invoiceHistory[0].invoiceNumber, invCancel.data.invoiceNumber)

    // Create quote from storefront cart, mark sent, and convert to order
    const prods = await request('products', py)
    const prod = prods.data.find((p) => p.salePrice > 0)
    assert.ok(prod)
    const quoteRes = await request('quotes/from-cart', py, 'POST', {
      customerName: 'Cliente Cotizacion',
      customerPhone: '+595981000111',
      customerEmail: 'cotizacion@example.com',
      items: [{ productId: prod.id, quantity: 2 }],
    })
    assert.equal(quoteRes.status, 201)
    assert.equal(quoteRes.data.status, 'draft')
    assert.equal(quoteRes.data.total, (prod.promoPrice ?? prod.salePrice) * 2)

    const sentRes = await request(`quotes/${quoteRes.data.id}/status`, py, 'PATCH', {
      status: 'sent',
    })
    assert.equal(sentRes.status, 200)
    assert.equal(sentRes.data.status, 'sent')

    const convRes = await request(`quotes/${quoteRes.data.id}/convert`, py, 'POST')
    assert.equal(convRes.status, 201)
    assert.equal(convRes.data.quote.status, 'converted')
    assert.equal(convRes.data.quote.convertedToOrderId, convRes.data.order.id)
    assert.equal(convRes.data.order.total, quoteRes.data.total)

    // Bulk delete quotes: converted quote is blocked, draft quote is deleted
    const draftQuote = await request('quotes/from-cart', py, 'POST', {
      customerName: 'Cliente Temporal',
      customerPhone: '+595981999888',
      items: [{ productId: prod.id, quantity: 1 }],
    })
    assert.equal(draftQuote.status, 201)
    const bulkQuotes = await request('quotes/bulk-delete', py, 'POST', {
      ids: [quoteRes.data.id, draftQuote.data.id],
    })
    assert.equal(bulkQuotes.status, 200)
    assert.deepEqual(bulkQuotes.data.deletedIds, [draftQuote.data.id])
    assert.deepEqual(bulkQuotes.data.blockedIds, [quoteRes.data.id])

    // Bulk delete customers: customer with active order is blocked, customer without orders is deleted (and its quotes cleaned)
    const allCusts = await request('customers', py)
    const tempCust = allCusts.data.find((c) => c.phone === '+595981999888')
    assert.ok(tempCust)
    const bulkCusts = await request('customers/bulk-delete', py, 'POST', {
      ids: [unpaidOrder.customerId, tempCust.id],
    })
    assert.equal(bulkCusts.status, 200)
    assert.deepEqual(bulkCusts.data.deletedIds, [tempCust.id])
    assert.deepEqual(bulkCusts.data.blockedIds, [unpaidOrder.customerId])
  })
}
