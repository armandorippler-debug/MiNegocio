import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { auth, authenticate } from './middleware/auth.ts'
import users from './routes/users.ts'
import roles from './routes/roles.ts'
import employees from './routes/employees.ts'
import products from './routes/products.ts'
import categories from './routes/categories.ts'
import customers from './routes/customers.ts'
import quotes from './routes/quotes.ts'
import orders from './routes/orders.ts'
import companies from './routes/companies.ts'
import plans from './routes/plans.ts'
import subscriptions from './routes/subscriptions.ts'
import permissions from './routes/permissions.ts'
import audit from './routes/audit.ts'
import storefront from './routes/storefront.ts'
import buyer from './routes/buyer.ts'
import reports from './routes/reports.ts'
import finance from './routes/finance.ts'
import importRoutes from './routes/import.ts'
const app = express()
const origins = ['http://127.0.0.1:3000', 'http://localhost:3000']
app.use((req, res, next) => {
  const origin = req.get('origin')
  if (!['127.0.0.1', 'localhost'].includes(req.hostname) || (origin && !origins.includes(origin)))
    return res.sendStatus(403)
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(cors({ origin: origins }), express.json({ limit: '10mb' }))
const uploadsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'uploads')
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    next()
  },
  express.static(uploadsDir),
)
app.get('/health', (_req, res) => res.json({ status: 'ok' }))
app.use('/api/storefront', storefront)
app.use('/api/auth', auth)
app.use('/api', authenticate)
for (const [name, router] of Object.entries({
  users,
  roles,
  employees,
  products,
  categories,
  customers,
  quotes,
  orders,
  companies,
  plans,
  subscriptions,
  permissions,
  audit,
  buyer,
  reports,
  finance,
  import: importRoutes,
}))
  app.use('/api/' + name, router)
export default app
