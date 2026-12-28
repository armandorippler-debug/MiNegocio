import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import companiesRouter from './routes/companies'
import productsRouter from './routes/products'
import usersRouter from './routes/users'
import ordersRouter from './routes/orders'
import quotesRouter from './routes/quotes'
import customersRouter from './routes/customers'
import categoriesRouter from './routes/categories'
import rolesRouter from './routes/roles'
import employeesRouter from './routes/employees'
import plansRouter from './routes/plans'
import subscriptionsRouter from './routes/subscriptions'
import permissionsRouter from './routes/permissions'
import {
  COMPANIES, USERS, ROLES, EMPLOYEES, PLANS, COMPANY_PLANS, SUBSCRIPTIONS,
  ACTIVITY_LOGS,
} from '../../shared/mockData'
import { companiesRepo, usersRepo, rolesRepo, employeesRepo, plansRepo, companyPlansRepo, subscriptionsRepo, activityLogsRepo } from './repositories/mockRepository'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 4000

app.use(cors())
app.use(express.json())

app.use('/api/companies', companiesRouter)
app.use('/api/products', productsRouter)
app.use('/api/users', usersRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/quotes', quotesRouter)
app.use('/api/customers', customersRouter)
app.use('/api/categories', categoriesRouter)
app.use('/api/roles', rolesRouter)
app.use('/api/employees', employeesRouter)
app.use('/api/plans', plansRouter)
app.use('/api/subscriptions', subscriptionsRouter)
app.use('/api/permissions', permissionsRouter)

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'minenegocio-server' })
})

async function seed() {
  await companiesRepo.seed(COMPANIES)
  await usersRepo.seed(USERS)
  await rolesRepo.seed(ROLES)
  await employeesRepo.seed(EMPLOYEES)
  await plansRepo.seed(PLANS)
  await companyPlansRepo.seed(COMPANY_PLANS)
  await subscriptionsRepo.seed(SUBSCRIPTIONS)
  await activityLogsRepo.seed(ACTIVITY_LOGS)
  console.log('Mock data seeded')
}

seed().catch(console.error)

app.listen(PORT, () => {
  console.log(`MiNegocio server running on port ${PORT}`)
})

export default app