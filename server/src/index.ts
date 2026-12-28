import express from 'express'
import cors from 'cors'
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
const app = express()
const origins = ['http://127.0.0.1:3000', 'http://localhost:3000']
app.use((req, res, next) => {
  const origin = req.get('origin')
  if (!['127.0.0.1', 'localhost'].includes(req.hostname) || (origin && !origins.includes(origin)))
    return res.sendStatus(403)
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(cors({ origin: origins }), express.json())
app.get('/health', (_req, res) => res.json({ status: 'ok' }))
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
}))
  app.use('/api/' + name, router)
export default app
