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
const isLanDev =
  process.env.NODE_ENV === 'development' && process.env.TEST_PRODUCTION !== '1'

function isPrivateLanHost(host: string) {
  return (
    host === '127.0.0.1' ||
    host === 'localhost' ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host)
  )
}

function isAllowedOrigin(origin: string) {
  if (origin === 'http://127.0.0.1:3000' || origin === 'http://localhost:3000') return true
  if (!isLanDev) return false
  try {
    const parsed = new URL(origin)
    return parsed.protocol === 'http:' && parsed.port === '3000' && isPrivateLanHost(parsed.hostname)
  } catch {
    return false
  }
}

app.use((req, res, next) => {
  const origin = req.get('origin')
  const hostAllowed = isLanDev
    ? isPrivateLanHost(req.hostname)
    : ['127.0.0.1', 'localhost'].includes(req.hostname)
  if (!hostAllowed || (origin && !isAllowedOrigin(origin))) return res.sendStatus(403)
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) return callback(null, true)
      return callback(null, false)
    },
  }),
  express.json({ limit: '10mb' }),
)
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
